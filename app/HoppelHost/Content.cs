namespace HoppelHost;

/// <summary>
/// Orijinal oyunun içeriği: sorular\de\{konu}\{cevap}.png
/// Dosya adı (uzantısız) doğru cevaptır, artikel dahil ("die Zwiebel").
/// </summary>
public sealed record Item(int TopicId, string Answer, string RelativePath);

public sealed record Topic(int Id, string NameTr, string NameEn, IReadOnlyList<Item> Items);

public static class Content
{
    // Orijinal oyunun README.txt dosyasındaki numaralar.
    static readonly (int Id, string Tr, string En)[] Names =
    {
        (1, "Giysiler", "Clothes"),
        (2, "Yiyecekler", "Food"),
        (3, "Meslekler", "Jobs"),
        (4, "Eşyalar", "Things"),
        (5, "Hayvanlar", "Animals"),
        (6, "Renkler", "Colors"),
        (7, "Tarihler", "Dates"),
        (8, "Sayılar", "Numbers"),
        (9, "Araçlar", "Vehicles"),
        (10, "Mobilyalar", "Furniture"),
        (11, "Sıfatlar", "Adjectives"),
    };

    static readonly string[] ImageExtensions = { ".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp" };

    /// <param name="contentRoot">icerik klasörü (içinde sorular\de ve sesler var)</param>
    public static List<Topic> Load(string contentRoot)
    {
        var topics = new List<Topic>();
        foreach (var (id, tr, en) in Names)
        {
            var dir = Path.Combine(contentRoot, "sorular", "de", id.ToString());
            var items = new List<Item>();
            if (Directory.Exists(dir))
            {
                foreach (var file in Directory.EnumerateFiles(dir).OrderBy(f => f, StringComparer.Ordinal))
                {
                    if (!ImageExtensions.Contains(Path.GetExtension(file).ToLowerInvariant())) continue;
                    var answer = Path.GetFileNameWithoutExtension(file).Trim();
                    items.Add(new Item(id, answer, $"sorular/de/{id}/{Path.GetFileName(file)}"));
                }
            }
            topics.Add(new Topic(id, tr, en, items));
        }
        return topics;
    }

    /// <summary>Uygulamanın yanındaki icerik klasörünü, yoksa geliştirme sırasında game\ klasörünü bulur.</summary>
    public static string FindRoot()
    {
        var beside = Path.Combine(AppContext.BaseDirectory, "icerik");
        if (Directory.Exists(Path.Combine(beside, "sorular"))) return beside;
        throw new DirectoryNotFoundException("İçerik klasörü bulunamadı: " + beside);
    }
}
