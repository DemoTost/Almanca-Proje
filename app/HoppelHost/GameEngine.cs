namespace HoppelHost;

/// <summary>
/// Orijinal oyunun kurallarının C# kopyası, kullanıcının istediği değişikliklerle:
///   doğru cevap +5 (bir taş ileri), yanlış cevap −5 (bir taş geri; puan 0'ın altına inmez),
///   kazanma puanına ilk ulaşan kazanır (ayarlardan 5–30 adım; puan = adım × 5),
///   her yeni soruda 750 ms kilit.
/// Eklenenler: tek oyuncu modu ve iki oyunculu yarış modu.
/// Yarış: ekran ikiye bölünür, her oyuncunun kendi sorusu vardır ve kendi 3 düğmesiyle cevaplar.
/// Oyuncular birbirini beklemez; havuca ilk ulaşan kazanır.
/// </summary>
public sealed class GameEngine
{
    public const int CorrectPoints = 5;
    public const int WrongPoints = 5;
    public const int DefaultWinScore = 100;
    /// <summary>Her oyuncunun takımında 3 düğme var: her soruda 3 seçenek (1 doğru + 2 yanlış).</summary>
    public const int OptionCount = 3;
    public static readonly TimeSpan AnswerLock = TimeSpan.FromMilliseconds(750);

    public sealed class Player
    {
        public required string Id { get; init; }   // "tek", "mavi" veya "kirmizi"
        public int Score;
        public int Correct;
        public int Wrong;
        public int Streak;
        public int BestStreak;

        // her oyuncunun kendi soru akışı
        internal Question? Current;
        internal bool AwaitingNext;
        internal DateTime ShownAt;
        internal int Number;
        internal Item? Last;
        internal readonly List<Item> Deck = new();
    }

    /// <param name="PlayerId">Sorunun sahibi: "tek", "mavi" ya da "kirmizi".</param>
    public sealed record Question(int Number, Item Item, string[] Options, int CorrectIndex, string PlayerId);

    public sealed record Result(int Choice, int CorrectChoice, bool IsCorrect, string PlayerId, int Streak, bool Finished);

    readonly Random _rng = new();
    List<Topic> _topics = new();
    List<Item> _pool = new();

    public int WinScore { get; private set; } = DefaultWinScore;
    public bool IsRunning { get; private set; }
    public bool IsVersus { get; private set; }
    public List<Player> Players { get; } = new();
    public Player? Winner { get; private set; }

    public void Start(bool versus, IEnumerable<Topic> chosenTopics, int winScore = DefaultWinScore)
    {
        WinScore = Math.Max(CorrectPoints, winScore);
        _topics = chosenTopics.Where(t => t.Items.Count > 0).ToList();
        if (_topics.Count == 0) throw new InvalidOperationException("Seçili konularda resim yok.");
        _pool = _topics.SelectMany(t => t.Items).ToList();
        IsVersus = versus;
        Players.Clear();
        if (versus)
        {
            Players.Add(new Player { Id = "mavi" });
            Players.Add(new Player { Id = "kirmizi" });
        }
        else
        {
            Players.Add(new Player { Id = "tek" });
        }
        Winner = null;
        IsRunning = true;
    }

    public void Stop() => IsRunning = false;

    /// <summary>Oyuncuyu bulur. Tek oyunculuda id yok sayılır.</summary>
    public Player? Find(string? playerId) =>
        IsVersus ? Players.FirstOrDefault(p => p.Id == playerId) : Players.FirstOrDefault();

    /// <summary>O oyuncu bir sonraki soruyu bekliyor mu (cevabı geldi, sıradaki soru henüz yok).</summary>
    public bool IsAwaitingNext(string? playerId) => Find(playerId)?.AwaitingNext == true;

    /// <summary>Oyuncunun yeni sorusu.</summary>
    public Question NextQuestion(string? playerId = null)
    {
        if (!IsRunning) throw new InvalidOperationException("Oyun başlamadı.");
        var p = Find(playerId) ?? throw new ArgumentException("Bilinmeyen oyuncu: " + playerId);
        var item = Draw(p);
        var options = BuildOptions(item, out var correctIndex);
        p.Number++;
        p.Current = new Question(p.Number, item, options, correctIndex, p.Id);
        p.AwaitingNext = false;
        p.ShownAt = DateTime.UtcNow;
        return p.Current;
    }

    /// <summary>
    /// Oyuncunun kendi sorusuna verdiği cevabı değerlendirir. Her cevap o oyuncunun sorusunu bitirir.
    /// Kilit süresindeyse, soru zaten cevaplandıysa ya da oyuncu bilinmiyorsa null döner.
    /// </summary>
    public Result? Answer(int choice, string? playerId = null)
    {
        if (!IsRunning) return null;
        var player = Find(playerId);
        if (player?.Current == null || player.AwaitingNext) return null;
        if (choice < 1 || choice > OptionCount) return null;
        if (DateTime.UtcNow - player.ShownAt < AnswerLock) return null;

        var isCorrect = choice - 1 == player.Current.CorrectIndex;
        if (isCorrect)
        {
            player.Score = Math.Min(WinScore, player.Score + CorrectPoints);
            player.Correct++;
            player.Streak++;
            player.BestStreak = Math.Max(player.BestStreak, player.Streak);
        }
        else
        {
            player.Score = Math.Max(0, player.Score - WrongPoints);
            player.Wrong++;
            player.Streak = 0;
        }
        player.AwaitingNext = true;
        if (player.Score >= WinScore)
        {
            Winner = player;
            IsRunning = false;
        }
        return new Result(choice, player.Current.CorrectIndex + 1, isCorrect, player.Id, player.Streak, Winner != null);
    }

    // Resimler her oyuncu için ayrı karıştırılır; hepsi gösterilince yeniden karıştırılır
    // (orijinal oyunda burada donuyordu).
    Item Draw(Player p)
    {
        if (p.Deck.Count == 0)
        {
            p.Deck.AddRange(_pool.OrderBy(_ => _rng.Next()));
            if (p.Deck.Count > 1 && p.Deck[^1] == p.Last) (p.Deck[0], p.Deck[^1]) = (p.Deck[^1], p.Deck[0]);
        }
        var item = p.Deck[^1];
        p.Deck.RemoveAt(p.Deck.Count - 1);
        p.Last = item;
        return item;
    }

    // Yanlış seçenekler aynı konudan gelir; doğru cevap 3 düğmenin herhangi birinde olabilir.
    string[] BuildOptions(Item item, out int correctIndex)
    {
        var sameTopic = _topics.First(t => t.Id == item.TopicId).Items
            .Select(i => i.Answer).Where(a => a != item.Answer).Distinct().OrderBy(_ => _rng.Next()).ToList();
        if (sameTopic.Count < OptionCount - 1)
        {
            sameTopic.AddRange(_pool.Select(i => i.Answer)
                .Where(a => a != item.Answer && !sameTopic.Contains(a)).Distinct().OrderBy(_ => _rng.Next()));
        }
        var options = sameTopic.Take(OptionCount - 1).ToList();
        correctIndex = _rng.Next(options.Count + 1);
        options.Insert(correctIndex, item.Answer);
        while (options.Count < OptionCount) options.Add("—");
        return options.ToArray();
    }
}
