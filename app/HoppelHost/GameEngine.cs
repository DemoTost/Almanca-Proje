namespace HoppelHost;

/// <summary>
/// Orijinal oyunun kurallarının C# kopyası:
///   doğru cevap +5, yanlış cevap −2 (puan 0'ın altına inmez), kazanma puanına ilk ulaşan kazanır
///   (orijinalde 100 = 20 adım; burada ayarlardan 5–30 adım seçilebilir),
///   her yeni soruda 750 ms kilit.
/// Eklenenler: tek oyuncu modu ve iki oyunculu (sırayla) mod.
/// </summary>
public sealed class GameEngine
{
    public const int CorrectPoints = 5;
    public const int WrongPoints = 2;
    public const int DefaultWinScore = 100;
    public static readonly TimeSpan AnswerLock = TimeSpan.FromMilliseconds(750);

    public sealed class Player
    {
        public required string Id { get; init; }   // "tek", "mavi" veya "kirmizi"
        public int Score;
        public int Correct;
        public int Wrong;
        public int Streak;
        public int BestStreak;
    }

    public sealed record Question(int Number, Item Item, string[] Options, int CorrectIndex, string PlayerId);

    public sealed record Result(int Choice, int CorrectChoice, bool IsCorrect, string PlayerId, int Streak, bool Finished);

    readonly Random _rng = new();
    readonly List<Item> _deck = new();
    List<Topic> _topics = new();
    List<Item> _pool = new();
    Item? _last;
    DateTime _shownAt;
    int _turn;
    int _number;

    public int WinScore { get; private set; } = DefaultWinScore;
    public bool IsRunning { get; private set; }
    public bool IsVersus { get; private set; }
    public List<Player> Players { get; } = new();
    public Question? Current { get; private set; }
    public bool AwaitingNext { get; private set; }
    public Player? Winner { get; private set; }

    public void Start(bool versus, IEnumerable<Topic> chosenTopics, int winScore = DefaultWinScore)
    {
        WinScore = Math.Max(CorrectPoints, winScore);
        _topics = chosenTopics.Where(t => t.Items.Count > 0).ToList();
        if (_topics.Count == 0) throw new InvalidOperationException("Seçili konularda resim yok.");
        _pool = _topics.SelectMany(t => t.Items).ToList();
        _deck.Clear();
        _last = null;
        _turn = 0;
        _number = 0;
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
        Current = null;
        AwaitingNext = false;
        IsRunning = true;
    }

    public void Stop()
    {
        IsRunning = false;
        Current = null;
        AwaitingNext = false;
    }

    public Question NextQuestion()
    {
        if (!IsRunning) throw new InvalidOperationException("Oyun başlamadı.");
        if (Current != null) _turn = (_turn + 1) % Players.Count;   // iki oyunculu modda sıra değişir
        var item = Draw();
        var options = BuildOptions(item, out var correctIndex);
        _number++;
        Current = new Question(_number, item, options, correctIndex, Players[_turn].Id);
        AwaitingNext = false;
        _shownAt = DateTime.UtcNow;
        return Current;
    }

    /// <summary>Cevabı değerlendirir. Kilit süresindeyse veya soru zaten cevaplandıysa null döner.</summary>
    public Result? Answer(int choice)
    {
        if (!IsRunning || Current == null || AwaitingNext) return null;
        if (choice < 1 || choice > 4) return null;
        if (DateTime.UtcNow - _shownAt < AnswerLock) return null;

        var player = Players[_turn];
        var isCorrect = choice - 1 == Current.CorrectIndex;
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

        AwaitingNext = true;
        if (player.Score >= WinScore)
        {
            Winner = player;
            IsRunning = false;
        }
        return new Result(choice, Current.CorrectIndex + 1, isCorrect, player.Id, player.Streak, Winner != null);
    }

    // Resimler karıştırılır; hepsi gösterilince yeniden karıştırılır (orijinal oyunda burada donuyordu).
    Item Draw()
    {
        if (_deck.Count == 0)
        {
            _deck.AddRange(_pool.OrderBy(_ => _rng.Next()));
            if (_deck.Count > 1 && _deck[^1] == _last) (_deck[0], _deck[^1]) = (_deck[^1], _deck[0]);
        }
        var item = _deck[^1];
        _deck.RemoveAt(_deck.Count - 1);
        _last = item;
        return item;
    }

    // Yanlış seçenekler aynı konudan gelir; doğru cevap 4 düğmenin herhangi birinde olabilir.
    string[] BuildOptions(Item item, out int correctIndex)
    {
        var sameTopic = _topics.First(t => t.Id == item.TopicId).Items
            .Select(i => i.Answer).Where(a => a != item.Answer).Distinct().OrderBy(_ => _rng.Next()).ToList();
        if (sameTopic.Count < 3)
        {
            sameTopic.AddRange(_pool.Select(i => i.Answer)
                .Where(a => a != item.Answer && !sameTopic.Contains(a)).Distinct().OrderBy(_ => _rng.Next()));
        }
        var options = sameTopic.Take(3).ToList();
        correctIndex = _rng.Next(4);
        options.Insert(correctIndex, item.Answer);
        while (options.Count < 4) options.Add("—");
        return options.ToArray();
    }
}
