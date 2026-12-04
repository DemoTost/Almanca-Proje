using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Web.WebView2.Core;

namespace HoppelHost;

/// <summary>
/// C# ↔ Dart köprüsü. Arayüz window.chrome.webview.postMessage(obje) ile mesaj gönderir,
/// C# PostWebMessageAsJson ile cevap verir. Her mesajda "tip" alanı vardır.
/// Mesajların tam listesi: ENTEGRASYON.md
/// </summary>
public sealed class Bridge
{
    public const string UiHost = "hoppel.arayuz";
    public const string ContentHost = "hoppel.icerik";

    readonly CoreWebView2 _web;
    readonly MainForm _form;
    readonly List<Topic> _topics;
    readonly Settings _settings;
    readonly GameEngine _engine = new();
    bool _gameOverSent;

    public Bridge(CoreWebView2 web, MainForm form, List<Topic> topics, Settings settings)
    {
        _web = web;
        _form = form;
        _topics = topics;
        _settings = settings;
    }

    public void OnMessage(string json)
    {
        JsonObject? msg;
        try { msg = JsonNode.Parse(json) as JsonObject; }
        catch (JsonException) { return; }
        if (msg == null) return;

        switch ((string?)msg["tip"])
        {
            case "hazir":
                SendStart();
                break;

            case "oyunuBaslat":
                StartGame(msg);
                break;

            case "cevap":
                var result = _engine.Answer((int?)msg["secim"] ?? 0, (string?)msg["oyuncu"]);
                if (result != null) SendResult(result);
                break;

            case "devam":
                // Her oyuncunun kendi soru akışı var: "devam" sadece o oyuncuya yeni soru getirir.
                if (_engine.Winner != null) { SendGameOver(); break; }
                var who = (string?)msg["oyuncu"];
                if (_engine.IsRunning && _engine.IsAwaitingNext(who)) SendQuestion(_engine.NextQuestion(who));
                break;

            case "ayarlar":
                ApplySettings(msg["ayarlar"] as JsonObject);
                break;

            case "anaMenu":
                _engine.Stop();
                break;

            case "tamEkran":
                _settings.TamEkran = !_settings.TamEkran;
                _form.SetFullscreen(_settings.TamEkran);
                _settings.Save();
                Send(new { tip = "ayarlar", ayarlar = _settings });
                break;

            case "cikis":
                _form.Close();
                break;
        }
    }

    void SendStart()
    {
        Send(new
        {
            tip = "baslangic",
            konular = _topics.Select(t => new
            {
                id = t.Id,
                ad = new { tr = t.NameTr, en = t.NameEn },
                soruSayisi = t.Items.Count,
            }),
            ayarlar = _settings,
            sesler = new
            {
                dogru = ContentUrl("sesler/correct.wav"),
                yanlis = ContentUrl("sesler/wrong.wav"),
                muzik = ContentUrl("sesler/background.wav"),
            },
            kurallar = new
            {
                dogruPuan = GameEngine.CorrectPoints,
                yanlisPuan = GameEngine.WrongPoints,
                kazanmaPuani = _settings.Adim * GameEngine.CorrectPoints,
                kilitMs = (int)GameEngine.AnswerLock.TotalMilliseconds,
            },
        });
    }

    void StartGame(JsonObject msg)
    {
        var versus = (string?)msg["mod"] == "iki";
        var ids = (msg["konular"] as JsonArray)?.Select(n => (int?)n ?? 0).ToHashSet() ?? new HashSet<int>();
        var chosen = _topics.Where(t => ids.Contains(t.Id) && t.Items.Count > 0).ToList();
        if (chosen.Count == 0)
        {
            Send(new { tip = "hata", kod = "konuYok" });
            return;
        }
        _engine.Start(versus, chosen, _settings.Adim * GameEngine.CorrectPoints);
        _gameOverSent = false;
        foreach (var p in _engine.Players) SendQuestion(_engine.NextQuestion(p.Id));
    }

    void SendQuestion(GameEngine.Question q)
    {
        Send(new
        {
            tip = "soru",
            no = q.Number,
            konu = q.Item.TopicId,
            resim = ContentUrl(q.Item.RelativePath),
            secenekler = q.Options,
            oyuncu = q.PlayerId,
            hedefPuan = _engine.WinScore,
            kilitMs = (int)GameEngine.AnswerLock.TotalMilliseconds,
        });
    }

    void SendResult(GameEngine.Result r)
    {
        Send(new
        {
            tip = "sonuc",
            secim = r.Choice,
            dogruSecim = r.CorrectChoice,
            dogru = r.IsCorrect,
            oyuncu = r.PlayerId,
            puanlar = _engine.Players.ToDictionary(p => p.Id, p => p.Score),
            seri = r.Streak,
            bitti = r.Finished,
        });
    }

    void SendGameOver()
    {
        if (_gameOverSent) return;   // iki oyuncunun "devam"ı da gelebilir: bir kez gönder
        _gameOverSent = true;
        Send(new
        {
            tip = "oyunBitti",
            kazanan = _engine.Winner!.Id,
            istatistik = _engine.Players.ToDictionary(p => p.Id, p => new
            {
                puan = p.Score,
                dogru = p.Correct,
                yanlis = p.Wrong,
                enUzunSeri = p.BestStreak,
            }),
        });
        _engine.Stop();
    }

    void ApplySettings(JsonObject? a)
    {
        if (a == null) return;
        var incoming = a.Deserialize<Settings>(Settings.Json);
        if (incoming == null) return;
        var fullscreenChanged = incoming.TamEkran != _settings.TamEkran;
        _settings.Dil = incoming.Dil == "en" ? "en" : "tr";
        _settings.Ses = incoming.Ses;
        _settings.Muzik = incoming.Muzik;
        _settings.MuzikSes = Settings.NormalizeYuzde(incoming.MuzikSes);
        _settings.EfektSes = Settings.NormalizeYuzde(incoming.EfektSes);
        _settings.HareketAzalt = incoming.HareketAzalt;
        _settings.TamEkran = incoming.TamEkran;
        _settings.Font = Settings.NormalizeFont(incoming.Font);
        _settings.Adim = Settings.NormalizeAdim(incoming.Adim);
        if (incoming.Tuslar.Count == Settings.KeySlots) _settings.Tuslar = incoming.Tuslar;
        _settings.SeciliKonular = incoming.SeciliKonular;
        _settings.Save();
        if (fullscreenChanged) _form.SetFullscreen(_settings.TamEkran);
    }

    static string ContentUrl(string relative) =>
        $"https://{ContentHost}/" + string.Join("/", relative.Split('/').Select(Uri.EscapeDataString));

    void Send(object message) => _web.PostWebMessageAsJson(JsonSerializer.Serialize(message, Settings.Json));
}
