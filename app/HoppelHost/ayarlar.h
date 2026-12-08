#pragma once

#include "ortak.h"

const int TUS_SAYISI = 6;

inline vector<vector<string>> varsayilan_tuslar(){
    vector<vector<string>> r;
    for(int i = 1; i <= TUS_SAYISI; i++){
        r.push_back({"Digit" + to_string(i), "Numpad" + to_string(i)});//stringe ekleme amacı
    }
    return r;
}

class ayarlar{
    public:

        string dil = "tr";
        bool ses = true;
        bool muzik = true;
        int muzik_ses = 60;
        int efekt_ses = 70;
        bool hareket_azalt = false;
        bool tam_ekran = true;
        string font = "uygulama";
        int adim = 20;
        vector<vector<string>> tuslar = varsayilan_tuslar();
        vi konular = {1, 2, 4, 3, 5, 6};
        bool konular_yok = false;
};

ayarlar ayar;
fs::path ayar_yolu;//bak
function<void(bool)> tam_ekran_yap;//böyle functiona gerek var mı
int adimlar[6] = {5, 10, 15, 20, 25, 30};

inline string font_duzelt(string f){
    if(f == "opendyslexic" || f == "sistem") return f;
    return "uygulama";
}

inline int yuzde_duzelt(int v){
    if(v > 100) return 100;
    if(v < 0) return 0;
    return v;
}

inline int adim_duzelt(int a){
    for(auto i : adimlar){
        if(i == a) return a;
    }
    return 20;
}

inline bool int_mi(js& x, int& v){
    if(x.is_number_unsigned()){//signed veya float ise false
        unsigned long long a = x.get<unsigned long long>();
        if(a > INT_MAX) return false;
        v = a;
        return true;
    }
    if(x.is_number_integer()){
        long long a = x.get<long long>();
        if(a < INT_MIN || a > INT_MAX) return false;
        v = a;
        return true;
    }
    return false;
}

inline bool sayi_mi(js& x, int& v){
    if(int_mi(x, v)) return true;
    if(!x.is_string()) return false;//float da hata olmazmı
    string s = x.get<string>();
    if(s.empty()) return false;
    long long a = 0;
    int i = 0;
    bool eksi = false;
    if(s[0] == '-' || s[0] == '+'){//burayı anlamadım
        eksi = s[0] == '-';
        i = 1;
    }
    if(i == s.size()) return false;
    for(; i < s.size(); i++){
        if(s[i] < '0' || s[i] > '9') return false;
        a = a * 10 + (s[i] - '0');
        if(a > 2147483648LL) return false;//bu neyin sınırı
    }
    if(eksi) a = -a;//direk üstte abs alabilirdik
    if(a < INT_MIN || a > INT_MAX) return false;
    v = a;
    return true;
}

inline bool yazi_mi(js& x, string& s){
    if(x.is_null()){
        s = "";
        return true;
    }
    if(!x.is_string()) return false;
    s = x.get<string>();
    return true;
}

inline bool mantik_mi(js& x, bool& b){
    if(!x.is_boolean()) return false;
    b = x.get<bool>();
    return true;
}

inline bool ayar_oku(js& j, ayarlar& s){
    if(!j.is_object()) return false;
    for(auto o : j.items()){
        string k = kucult(o.key());
        js v = o.value();
        if(k == "dil"){ if(!yazi_mi(v, s.dil)) return false; }
        else if(k == "ses"){ if(!mantik_mi(v, s.ses)) return false; }
        else if(k == "muzik"){ if(!mantik_mi(v, s.muzik)) return false; }
        else if(k == "muzikses"){ if(!sayi_mi(v, s.muzik_ses)) return false; }
        else if(k == "efektses"){ if(!sayi_mi(v, s.efekt_ses)) return false; }
        else if(k == "hareketazalt"){ if(!mantik_mi(v, s.hareket_azalt)) return false; }
        else if(k == "tamekran"){ if(!mantik_mi(v, s.tam_ekran)) return false; }
        else if(k == "font"){ if(!yazi_mi(v, s.font)) return false; }
        else if(k == "adim"){ if(!sayi_mi(v, s.adim)) return false; }
        else if(k == "tuslar"){
            if(!v.is_array()) return false;
            s.tuslar.clear();
            for(auto a : v){
                vector<string> satir;
                if(a.is_array()){
                    for(auto b : a){
                        string t;
                        if(!yazi_mi(b, t)) return false;
                        satir.push_back(t);
                    }
                }
                else if(!a.is_null()) return false;
                s.tuslar.push_back(satir);
            }
        }
        else if(k == "secilikonular"){
            s.konular.clear();
            s.konular_yok = false;
            if(v.is_null()) s.konular_yok = true;
            else if(v.is_array()){
                for(auto a : v){
                    int n;
                    if(!sayi_mi(a, n)) return false;
                    s.konular.push_back(n);
                }
            }
            else return false;
        }
    }
    return true;
}

inline js ayar_json(ayarlar& s){
    js j;
    j["dil"] = s.dil;
    j["ses"] = s.ses;
    j["muzik"] = s.muzik;
    j["muzikSes"] = s.muzik_ses;
    j["efektSes"] = s.efekt_ses;
    j["hareketAzalt"] = s.hareket_azalt;
    j["tamEkran"] = s.tam_ekran;
    j["font"] = s.font;
    j["adim"] = s.adim;
    j["tuslar"] = s.tuslar;
    if(s.konular_yok) j["seciliKonular"] = nullptr;
    else j["seciliKonular"] = s.konular;
    return j;
}

inline void ayar_kaydet(){
    error_code ec;
    fs::create_directories(ayar_yolu.parent_path(), ec);
    ofstream f(ayar_yolu, ios::binary);
    if(!f) return;
    string t = ayar_json(ayar).dump(2, ' ', false, js::error_handler_t::replace);
    f.write(t.data(), t.size());
}

inline void ayar_yukle(){
    ayar = ayarlar();
    error_code ec;
    if(!fs::is_regular_file(ayar_yolu, ec)) return;
    ifstream f(ayar_yolu, ios::binary);
    if(!f) return;
    string t((istreambuf_iterator<char>(f)), istreambuf_iterator<char>());
    if(t.size() >= 3 && t.substr(0, 3) == "\xEF\xBB\xBF") t = t.substr(3);
    js j = js::parse(t, nullptr, false);
    if(j.is_discarded()) return;
    ayarlar s;
    if(!j.is_null()){
        if(!ayar_oku(j, s)) return;
    }
    if(s.tuslar.size() != TUS_SAYISI) s.tuslar = varsayilan_tuslar();
    if(s.dil != "en") s.dil = "tr";
    s.font = font_duzelt(s.font);
    s.adim = adim_duzelt(s.adim);
    s.muzik_ses = yuzde_duzelt(s.muzik_ses);
    s.efekt_ses = yuzde_duzelt(s.efekt_ses);
    ayar = s;
}

inline void ayar_uygula(js& a){
    ayarlar yeni;
    if(!ayar_oku(a, yeni)) return;
    bool tam_degisti = yeni.tam_ekran != ayar.tam_ekran;
    ayar.dil = yeni.dil == "en" ? "en" : "tr";
    ayar.ses = yeni.ses;
    ayar.muzik = yeni.muzik;
    ayar.muzik_ses = yuzde_duzelt(yeni.muzik_ses);
    ayar.efekt_ses = yuzde_duzelt(yeni.efekt_ses);
    ayar.hareket_azalt = yeni.hareket_azalt;
    ayar.tam_ekran = yeni.tam_ekran;
    ayar.font = font_duzelt(yeni.font);
    ayar.adim = adim_duzelt(yeni.adim);
    if(yeni.tuslar.size() == TUS_SAYISI) ayar.tuslar = yeni.tuslar;
    ayar.konular = yeni.konular;
    ayar.konular_yok = yeni.konular_yok;
    ayar_kaydet();
    if(tam_degisti) tam_ekran_yap(ayar.tam_ekran);
}
