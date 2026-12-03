using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace HoppelHost;

/// <summary>Tek pencere: tamamı WebView2. Arayüz Dart ile yazıldı, bu form sadece onu barındırır.</summary>
public sealed class MainForm : Form
{
    static readonly Color Sky = Color.FromArgb(0xA6, 0xE5, 0xFC);

    readonly WebView2 _web = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Sky };
    readonly Settings _settings = Settings.Load();
    Bridge? _bridge;

    public MainForm()
    {
        Text = "Hoppel";
        try { Icon = Icon.ExtractAssociatedIcon(Environment.ProcessPath!); } catch (Exception) { /* simgesiz devam */ }
        BackColor = Sky;
        MinimumSize = new Size(960, 600);
        StartPosition = FormStartPosition.CenterScreen;
        Size = new Size(1280, 760);
        WindowState = FormWindowState.Maximized;
        Controls.Add(_web);
        Load += async (_, _) => await InitAsync();
    }

    async Task InitAsync()
    {
        if (_settings.TamEkran) SetFullscreen(true);

        string contentRoot, uiRoot;
        List<Topic> topics;
        try
        {
            contentRoot = Content.FindRoot();
            uiRoot = Path.Combine(AppContext.BaseDirectory, "ui");
            if (!File.Exists(Path.Combine(uiRoot, "index.html")))
                throw new FileNotFoundException("Arayüz bulunamadı (önce frontend\\build.ps1 çalıştırılmalı): " + uiRoot);
            topics = Content.Load(contentRoot);
        }
        catch (Exception ex)
        {
            MessageBox.Show(this, ex.Message, "Hoppel", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
            return;
        }

        try
        {
            var userData = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Hoppel", "WebView2");
            // Müzik ve sesler kullanıcı dokunmadan da çalabilsin.
            var options = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
            var env = await CoreWebView2Environment.CreateAsync(null, userData, options);
            await _web.EnsureCoreWebView2Async(env);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show(this, "Bu bilgisayarda Microsoft Edge WebView2 Runtime yok.\nhttps://developer.microsoft.com/microsoft-edge/webview2/ adresinden kurabilirsiniz.",
                "Hoppel", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
            return;
        }

        var core = _web.CoreWebView2;
        core.SetVirtualHostNameToFolderMapping(Bridge.UiHost, uiRoot, CoreWebView2HostResourceAccessKind.DenyCors);
        core.SetVirtualHostNameToFolderMapping(Bridge.ContentHost, contentRoot, CoreWebView2HostResourceAccessKind.Allow);

        var s = core.Settings;
        s.IsZoomControlEnabled = false;
        s.IsStatusBarEnabled = false;
        s.IsPinchZoomEnabled = false;
        s.IsSwipeNavigationEnabled = false;
#if !DEBUG
        s.AreDefaultContextMenusEnabled = false;
        s.AreDevToolsEnabled = false;
        s.AreBrowserAcceleratorKeysEnabled = false;
#endif

        _bridge = new Bridge(core, this, topics, _settings);
        core.WebMessageReceived += (_, e) => _bridge.OnMessage(e.WebMessageAsJson);
        core.Navigate($"https://{Bridge.UiHost}/index.html");
    }

    public void SetFullscreen(bool on)
    {
        SuspendLayout();
        if (on)
        {
            FormBorderStyle = FormBorderStyle.None;
            WindowState = FormWindowState.Normal;   // görev çubuğunun üstünü de kaplamak için önce Normal
            WindowState = FormWindowState.Maximized;
        }
        else
        {
            FormBorderStyle = FormBorderStyle.Sizable;
            WindowState = FormWindowState.Maximized;
        }
        ResumeLayout();
    }
}
