using System.Text.Json;

namespace HoppelHost;

/// <summary>Kalıcı ayarlar: %APPDATA%\Hoppel\ayarlar.json</summary>
public sealed class Settings
{
    public string Dil { get; set; } = "tr";              // menü dili: "tr" veya "en"
    public bool Ses { get; set; } = true;                // doğru/yanlış sesleri
    public bool Muzik { get; set; } = true;              // arka plan müziği
    public bool HareketAzalt { get; set; }               // zıplama yerine kayma
    public bool TamEkran { get; set; }
    /// <summary>Yazı tipi: "uygulama" (varsayılan), "opendyslexic" veya "sistem".</summary>
    public string Font { get; set; } = "uygulama";
    /// <summary>Havuca kaç adım (doğru cevap): 5–30, 5'er 5'er. Kazanma puanı = Adim × 5.</summary>
    public int Adim { get; set; } = 20;
    /// <summary>4 fiziksel düğme: her biri için kabul edilen KeyboardEvent.code değerleri.</summary>
    public List<List<string>> Tuslar { get; set; } = DefaultKeys();
    public List<int> SeciliKonular { get; set; } = new() { 1, 2, 3, 5, 6 };

    public static List<List<string>> DefaultKeys() => new()
    {
        new() { "Digit1", "Numpad1" },
        new() { "Digit2", "Numpad2" },
        new() { "Digit3", "Numpad3" },
        new() { "Digit4", "Numpad4" },
    };

    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { WriteIndented = true };

    static string FilePath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Hoppel", "ayarlar.json");

    public static string NormalizeFont(string? f) => f is "opendyslexic" or "sistem" ? f : "uygulama";

    public static readonly int[] AdimSecenekleri = { 5, 10, 15, 20, 25, 30 };
    public static int NormalizeAdim(int a) => AdimSecenekleri.Contains(a) ? a : 20;

    public static Settings Load()
    {
        try
        {
            if (File.Exists(FilePath))
            {
                var s = JsonSerializer.Deserialize<Settings>(File.ReadAllText(FilePath), Json) ?? new Settings();
                if (s.Tuslar.Count != 4) s.Tuslar = DefaultKeys();
                if (s.Dil != "en") s.Dil = "tr";
                s.Font = NormalizeFont(s.Font);
                s.Adim = NormalizeAdim(s.Adim);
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
