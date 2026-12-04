using System.Text.Json;

namespace HoppelHost;

/// <summary>Kalıcı ayarlar: %APPDATA%\Hoppel\ayarlar.json</summary>
public sealed class Settings
{
    public string Dil { get; set; } = "tr";              // menü dili: "tr" veya "en"
    public bool Ses { get; set; } = true;                // doğru/yanlış sesleri
    public bool Muzik { get; set; } = true;              // arka plan müziği
    /// <summary>Müzik sesi: yüzde 0–100 (kaydırıcı).</summary>
    public int MuzikSes { get; set; } = 60;
    /// <summary>Doğru/yanlış efekt sesi: yüzde 0–100 (kaydırıcı).</summary>
    public int EfektSes { get; set; } = 70;
    public bool HareketAzalt { get; set; }               // zıplama yerine kayma
    public bool TamEkran { get; set; }
    /// <summary>Yazı tipi: "uygulama" (varsayılan), "opendyslexic" veya "sistem".</summary>
    public string Font { get; set; } = "uygulama";
    /// <summary>Havuca kaç adım (doğru cevap): 5–30, 5'er 5'er. Kazanma puanı = Adim × 5.</summary>
    public int Adim { get; set; } = 20;
    /// <summary>
    /// İki takım × 3 fiziksel düğme = 6 giriş, sırayla: mavi 1-2-3, kırmızı 1-2-3.
    /// Her giriş o düğme için kabul edilen KeyboardEvent.code değerleri.
    /// </summary>
    public List<List<string>> Tuslar { get; set; } = DefaultKeys();
    public List<int> SeciliKonular { get; set; } = new() { 1, 2, 3, 5, 6 };

    public static List<List<string>> DefaultKeys() => new()
    {
        new() { "Digit1", "Numpad1" },
        new() { "Digit2", "Numpad2" },
        new() { "Digit3", "Numpad3" },
        new() { "Digit4", "Numpad4" },
        new() { "Digit5", "Numpad5" },
        new() { "Digit6", "Numpad6" },
    };

    public const int KeySlots = 6;

    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { WriteIndented = true };

    static string FilePath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Hoppel", "ayarlar.json");

    public static string NormalizeFont(string? f) => f is "opendyslexic" or "sistem" ? f : "uygulama";

    public static int NormalizeYuzde(int v) => Math.Clamp(v, 0, 100);

    public static readonly int[] AdimSecenekleri = { 5, 10, 15, 20, 25, 30 };
    public static int NormalizeAdim(int a) => AdimSecenekleri.Contains(a) ? a : 20;

    public static Settings Load()
    {
        try
        {
            if (File.Exists(FilePath))
            {
                var s = JsonSerializer.Deserialize<Settings>(File.ReadAllText(FilePath), Json) ?? new Settings();
                if (s.Tuslar.Count != KeySlots) s.Tuslar = DefaultKeys();   // eski 4 düğmeli kayıt da sıfırlanır
                if (s.Dil != "en") s.Dil = "tr";
                s.Font = NormalizeFont(s.Font);
                s.Adim = NormalizeAdim(s.Adim);
                s.MuzikSes = NormalizeYuzde(s.MuzikSes);
                s.EfektSes = NormalizeYuzde(s.EfektSes);
                return s;
            }
        }
        catch (Exception) { /* bozuk dosya: varsayılanlarla devam */ }
        return new Settings();
    }

    public void Save()
    {
        Directory.CreateDirectory(Path.GetDirectoryName(FilePath)!);
        File.WriteAllText(FilePath, JsonSerializer.Serialize(this, Json));
    }
}
