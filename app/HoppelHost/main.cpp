#include <windows.h>
#include <shlobj.h>
#include <knownfolders.h>
#include <wrl.h>
#include <wil/com.h>
#include <WebView2.h>
#include <WebView2EnvironmentOptions.h>

#include "kopru.h"
#include "paket.h"

using namespace Microsoft::WRL;

#define IDI_APPICON 1

const wchar_t* SINIF = L"HoppelPencere";
const int PENCERE_W = 1280;
const int PENCERE_H = 760;
const int MIN_W = 960;
const int MIN_H = 600;
const COLORREF GOKYUZU = RGB(0xA6, 0xE5, 0xFC);

HWND pencere;
wil::com_ptr_nothrow<ICoreWebView2Environment> ortam;
wil::com_ptr_nothrow<ICoreWebView2Controller> kontrol;
wil::com_ptr_nothrow<ICoreWebView2> web;
EventRegistrationToken belirtec;
fs::path ui_dizin;
fs::path icerik_dizin;
fs::path veri_dizin;
bool tam_mi = false;
WINDOWPLACEMENT onceki = {sizeof(WINDOWPLACEMENT)};

inline wstring genis(string s){
    u16string u = utf16(s);
    return wstring(u.begin(), u.end());
}

inline string dar(wstring w){
    return utf8(u16string(w.begin(), w.end()));
}

inline fs::path bilinen_klasor(REFKNOWNFOLDERID id){
    wil::unique_cotaskmem_string yol;
    if(FAILED(SHGetKnownFolderPath(id, 0, nullptr, yol.put()))) return fs::temp_directory_path();
    return fs::path(yol.get());
}

inline fs::path exe_yolu(){
    wstring yol(32768, 0);
    int n = GetModuleFileNameW(nullptr, &yol[0], yol.size());
    yol.resize(n);
    return fs::path(yol);
}

inline void hata_ver(string yazi){
    MessageBoxW(pencere, genis(yazi).c_str(), L"Hoppel", MB_OK | MB_ICONERROR);
    PostMessageW(pencere, WM_CLOSE, 0, 0);
}

inline void web_hatasi(HRESULT hr){
    if(hr == HRESULT_FROM_WIN32(ERROR_FILE_NOT_FOUND) || hr == HRESULT_FROM_WIN32(ERROR_PATH_NOT_FOUND)){
        hata_ver("Bu bilgisayarda Microsoft Edge WebView2 Runtime yok.\nhttps://developer.microsoft.com/microsoft-edge/webview2/ adresinden kurabilirsiniz.");
        return;
    }
    char t[100];
    snprintf(t, sizeof(t), "WebView2 başlatılamadı (0x%08X).", (unsigned int)hr);
    hata_ver(t);
}

inline void tam_ekran_ayarla(bool ac){
    if(ac){
        if(!tam_mi){
            onceki.length = sizeof(onceki);
            GetWindowPlacement(pencere, &onceki);
        }
        tam_mi = true;
        MONITORINFO mi = {sizeof(MONITORINFO)};
        GetMonitorInfoW(MonitorFromWindow(pencere, MONITOR_DEFAULTTONEAREST), &mi);
        if(IsZoomed(pencere)) ShowWindow(pencere, SW_SHOWNORMAL);
        LONG_PTR stil = GetWindowLongPtrW(pencere, GWL_STYLE);
        SetWindowLongPtrW(pencere, GWL_STYLE, (stil & ~WS_OVERLAPPEDWINDOW) | WS_POPUP);
        SetWindowPos(pencere, HWND_TOP, mi.rcMonitor.left, mi.rcMonitor.top, mi.rcMonitor.right - mi.rcMonitor.left, mi.rcMonitor.bottom - mi.rcMonitor.top, SWP_NOOWNERZORDER | SWP_FRAMECHANGED | SWP_SHOWWINDOW);
    }
    else{
        LONG_PTR stil = GetWindowLongPtrW(pencere, GWL_STYLE);
        SetWindowLongPtrW(pencere, GWL_STYLE, (stil & ~WS_POPUP) | WS_OVERLAPPEDWINDOW);
        SetWindowPos(pencere, nullptr, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOOWNERZORDER | SWP_FRAMECHANGED);
        if(tam_mi){
            onceki.showCmd = SW_SHOWMAXIMIZED;
            SetWindowPlacement(pencere, &onceki);
        }
        else ShowWindow(pencere, SW_SHOWMAXIMIZED);
        tam_mi = false;
    }
}

inline HRESULT kontrol_hazir(HRESULT hr, ICoreWebView2Controller* k){
    if(FAILED(hr) || !k){
        web_hatasi(hr);
        return hr;
    }
    kontrol = k;
    kontrol->get_CoreWebView2(web.put());

    auto k2 = kontrol.try_query<ICoreWebView2Controller2>();
    if(k2){
        COREWEBVIEW2_COLOR renk = {255, 0xA6, 0xE5, 0xFC};
        k2->put_DefaultBackgroundColor(renk);
    }
    RECT r;
    GetClientRect(pencere, &r);
    kontrol->put_Bounds(r);

    auto w3 = web.try_query<ICoreWebView2_3>();
    if(!w3){
        hata_ver("WebView2 Runtime çok eski, lütfen güncelleyin.");
        return E_NOINTERFACE;
    }
    w3->SetVirtualHostNameToFolderMapping(genis(UI_HOST).c_str(), ui_dizin.c_str(), COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_DENY_CORS);
    w3->SetVirtualHostNameToFolderMapping(genis(ICERIK_HOST).c_str(), icerik_dizin.c_str(), COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_ALLOW);

    wil::com_ptr_nothrow<ICoreWebView2Settings> st;
    web->get_Settings(st.put());
    st->put_IsZoomControlEnabled(FALSE);
    st->put_IsStatusBarEnabled(FALSE);
    auto st5 = st.try_query<ICoreWebView2Settings5>();
    if(st5) st5->put_IsPinchZoomEnabled(FALSE);
    auto st6 = st.try_query<ICoreWebView2Settings6>();
    if(st6) st6->put_IsSwipeNavigationEnabled(FALSE);
#ifndef HOPPEL_DEBUG
    st->put_AreDefaultContextMenusEnabled(FALSE);
    st->put_AreDevToolsEnabled(FALSE);
    auto st3 = st.try_query<ICoreWebView2Settings3>();
    if(st3) st3->put_AreBrowserAcceleratorKeysEnabled(FALSE);
#endif

    web->add_WebMessageReceived(Callback<ICoreWebView2WebMessageReceivedEventHandler>(
        [](ICoreWebView2* gonderen, ICoreWebView2WebMessageReceivedEventArgs* args) -> HRESULT {
            wil::unique_cotaskmem_string metin;
            if(SUCCEEDED(args->get_WebMessageAsJson(metin.put())) && metin) mesaj_al(dar(metin.get()));
            return S_OK;
        }).Get(), &belirtec);

    web->Navigate(genis("https://" + UI_HOST + "/index.html").c_str());
    kontrol->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
    return S_OK;
}

inline HRESULT ortam_hazir(HRESULT hr, ICoreWebView2Environment* e){
    if(FAILED(hr) || !e){
        web_hatasi(hr);
        return hr;
    }
    ortam = e;
    return ortam->CreateCoreWebView2Controller(pencere, Callback<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(
        [](HRESULT h, ICoreWebView2Controller* k) -> HRESULT {
            return kontrol_hazir(h, k);
        }).Get());
}

inline void web_baslat(){
    string hata;
    error_code ec;
    fs::path taban;
    if(!taban_bul(exe_yolu(), fs::temp_directory_path(ec), taban, hata)){
        hata_ver(hata);
        return;
    }
    icerik_dizin = taban / "icerik";
    ui_dizin = taban / "ui";
    if(!fs::is_directory(icerik_dizin / "sorular", ec)){
        hata_ver("İçerik klasörü bulunamadı: " + icerik_dizin.u8string());
        return;
    }
    if(!fs::is_regular_file(ui_dizin / "index.html", ec)){
        hata_ver("Arayüz bulunamadı (önce frontend\\build.ps1 çalıştırılmalı): " + ui_dizin.u8string());
        return;
    }
    konulari_yukle(icerik_dizin);

    auto secenek = Make<CoreWebView2EnvironmentOptions>();
    secenek->put_AdditionalBrowserArguments(L"--autoplay-policy=no-user-gesture-required");
    HRESULT hr = CreateCoreWebView2EnvironmentWithOptions(nullptr, veri_dizin.c_str(), secenek.Get(),
        Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(
            [](HRESULT h, ICoreWebView2Environment* e) -> HRESULT {
                return ortam_hazir(h, e);
            }).Get());
    if(FAILED(hr)) web_hatasi(hr);
}

LRESULT CALLBACK wnd_proc(HWND hwnd, UINT msg, WPARAM wparam, LPARAM lparam){
    switch(msg){
        case(WM_SIZE):{
            if(kontrol){
                RECT r;
                GetClientRect(hwnd, &r);
                kontrol->put_Bounds(r);
            }
            break;
        }
        case(WM_MOVE):
        case(WM_MOVING):
            if(kontrol) kontrol->NotifyParentWindowPositionChanged();
            break;
        case(WM_SETFOCUS):
            if(kontrol) kontrol->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
            return 0;
        case(WM_GETMINMAXINFO):{
            MINMAXINFO* mm = (MINMAXINFO*)lparam;
            mm->ptMinTrackSize.x = MIN_W;
            mm->ptMinTrackSize.y = MIN_H;
            return 0;
        }
        case(WM_DPICHANGED):{
            RECT* r = (RECT*)lparam;
            SetWindowPos(hwnd, nullptr, r->left, r->top, r->right - r->left, r->bottom - r->top, SWP_NOZORDER | SWP_NOACTIVATE);
            return 0;
        }
        case(WM_DESTROY):
            if(web) web->remove_WebMessageReceived(belirtec);
            if(kontrol) kontrol->Close();
            web.reset();
            kontrol.reset();
            ortam.reset();
            PostQuitMessage(0);
            return 0;
    }
    return DefWindowProcW(hwnd, msg, wparam, lparam);
}

int WINAPI wWinMain(HINSTANCE hinst, HINSTANCE hprev, PWSTR cmd, int show) {
    if(FAILED(CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED))) return 1;

    ayar_yolu = bilinen_klasor(FOLDERID_RoamingAppData) / "Hoppel" / "ayarlar.json";
    veri_dizin = bilinen_klasor(FOLDERID_LocalAppData) / "Hoppel" / "WebView2";
    ayar_yukle();
    yolla = [](string s){
        if(web) web->PostWebMessageAsJson(genis(s).c_str());
    };
    tam_ekran_yap = tam_ekran_ayarla;
    pencere_kapat = [](){
        PostMessageW(pencere, WM_CLOSE, 0, 0);
    };

    WNDCLASSEXW wc = {sizeof(WNDCLASSEXW)};
    wc.lpfnWndProc = wnd_proc;
    wc.hInstance = hinst;
    wc.lpszClassName = SINIF;
    wc.hCursor = LoadCursorW(nullptr, IDC_ARROW);
    wc.hbrBackground = CreateSolidBrush(GOKYUZU);
    wc.hIcon = (HICON)LoadImageW(hinst, MAKEINTRESOURCEW(IDI_APPICON), IMAGE_ICON, GetSystemMetrics(SM_CXICON), GetSystemMetrics(SM_CYICON), LR_DEFAULTCOLOR);
    wc.hIconSm = (HICON)LoadImageW(hinst, MAKEINTRESOURCEW(IDI_APPICON), IMAGE_ICON, GetSystemMetrics(SM_CXSMICON), GetSystemMetrics(SM_CYSMICON), LR_DEFAULTCOLOR);
    RegisterClassExW(&wc);

    RECT wa;
    SystemParametersInfoW(SPI_GETWORKAREA, 0, &wa, 0);
    int x = wa.left + (wa.right - wa.left - PENCERE_W) / 2;
    int y = wa.top + (wa.bottom - wa.top - PENCERE_H) / 2;
    pencere = CreateWindowExW(0, SINIF, L"Hoppel", WS_OVERLAPPEDWINDOW, x, y, PENCERE_W, PENCERE_H, nullptr, nullptr, hinst, nullptr);
    if(!pencere) return 1;

    if(ayar.tam_ekran) tam_ekran_ayarla(true);
    else ShowWindow(pencere, SW_SHOWMAXIMIZED);
    UpdateWindow(pencere);
    web_baslat();

    MSG m;
    while(GetMessageW(&m, nullptr, 0, 0) > 0){
        TranslateMessage(&m);
        DispatchMessageW(&m);
    }
    CoUninitialize();

    return 0;
}
