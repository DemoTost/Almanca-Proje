#pragma once

#include "ortak.h"

const int DOGRU_PUAN = 5;
const int YANLIS_PUAN = 5;
const int VARSAYILAN_PUAN = 100;
const int SIK = 3;
const int KILIT_MS = 750;

class item{
    public:

        int konu_id;
        string cevap;
        string yol;
};

class konu{
    public:

        int id;
        string tr;
        string en;
        vector<item> items;
};

class soru{
    public:

        int no = 0;
        int ix = -1;
        vector<string> sik;
        int dogru = 0;
        string sahip;
};

class sonuc{
    public:

        int secim = 0;
        int dogru_secim = 0;
        bool dogru = false;
        string oyuncu;
        int seri = 0;
        bool bitti = false;
};

class oyuncu{
    public:

        string id;
        int puan = 0;
        int dogru = 0;
        int yanlis = 0;
        int seri = 0;
        int en_uzun = 0;
        bool sorulu = false;
        bool bekliyor = false;
        soru su;
        chrono::steady_clock::time_point gosterim;
        int numara = 0;
        int son = -1;
        vi deste;
};

string adlar[11][2] = {
    {"Giysiler", "Clothes"},
    {"Yiyecekler", "Food"},
    {"Meslekler", "Jobs"},
    {"Eşyalar", "Things"},
    {"Hayvanlar", "Animals"},
    {"Renkler", "Colors"},
    {"Tarihler", "Dates"},
    {"Sayılar", "Numbers"},
    {"Araçlar", "Vehicles"},
    {"Mobilyalar", "Furniture"},
    {"Sıfatlar", "Adjectives"}
};
string uzantilar[6] = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp"};

vector<konu> konular;
vector<konu> secili;
vector<item> havuz;
vector<oyuncu> oyuncular;
int kazan_puan = VARSAYILAN_PUAN;
int kazanan = -1;
bool calisiyor = false;
bool iki_kisilik = false;
mt19937 rng(random_device{}() ^ (unsigned int)chrono::steady_clock::now().time_since_epoch().count());

inline string kucult(string s){
    for(int i = 0; i < s.size(); i++){
        if(s[i] >= 'A' && s[i] <= 'Z') s[i] += 32;
    }
    return s;
}

inline bool bosluk(char c){
    return c == ' ' || (c >= 9 && c <= 13) || (c >= 28 && c <= 31);
}

inline string kirp(string s){
    int a = 0, b = s.size();
    while(a < b && bosluk(s[a])) a++;
    while(b > a && bosluk(s[b-1])) b--;
    return s.substr(a, b-a);
}

inline string uzanti(string ad){
    int p = ad.rfind('.');
    if(p == -1 || p + 1 == ad.size()) return "";
    return ad.substr(p);
}

inline string uzantisiz(string ad){
    int p = ad.rfind('.');
    if(p == -1) return ad;
    return ad.substr(0, p);
}

inline void konulari_yukle(fs::path icerik){
    konular.clear();
    for(int id = 1; id <= 11; id++){
        konu k;
        k.id = id;
        k.tr = adlar[id-1][0];
        k.en = adlar[id-1][1];
        fs::path dizin = icerik / "sorular" / "de" / to_string(id);
        error_code ec;
        vector<pair<u16string, string>> dosyalar;
        if(fs::is_directory(dizin, ec)){
            for(auto e : fs::directory_iterator(dizin, ec)){
                error_code ec2;
                if(!e.is_regular_file(ec2)) continue;
                string ad = e.path().filename().u8string();
                dosyalar.push_back({utf16(ad), ad});
            }
        }
        sort(dosyalar.begin(), dosyalar.end());
        for(auto d : dosyalar){
            string ad = d.second;
            bool resim = false;
            for(auto u : uzantilar){
                if(kucult(uzanti(ad)) == u) resim = true;
            }
            if(!resim) continue;
            k.items.push_back({id, kirp(uzantisiz(ad)), "sorular/de/" + to_string(id) + "/" + ad});
        }
        konular.push_back(k);
    }
}

inline void baslat(bool iki, vector<konu>& secilen, int puan){
    kazan_puan = max(DOGRU_PUAN, puan);
    secili.clear();
    for(auto k : secilen){
        if(k.items.size() > 0) secili.push_back(k);
    }
    havuz.clear();
    for(auto k : secili){
        for(auto i : k.items) havuz.push_back(i);
    }
    iki_kisilik = iki;
    oyuncular.clear();
    if(iki){
        oyuncu a, b;
        a.id = "mavi";
        b.id = "kirmizi";
        oyuncular.push_back(a);
        oyuncular.push_back(b);
    }
    else{
        oyuncu a;
        a.id = "tek";
        oyuncular.push_back(a);
    }
    kazanan = -1;
    calisiyor = true;
}

inline void durdur(){
    calisiyor = false;
}

inline int bul(string id){
    if(oyuncular.empty()) return -1;
    if(!iki_kisilik) return 0;
    for(int i = 0; i < oyuncular.size(); i++){
        if(oyuncular[i].id == id) return i;
    }
    return -1;
}

inline bool bekliyor_mu(string id){
    int p = bul(id);
    return p != -1 && oyuncular[p].bekliyor;
}

inline int cek(oyuncu& p){
    if(p.deste.empty()){
        for(int i = 0; i < havuz.size(); i++) p.deste.push_back(i);
        shuffle(p.deste.begin(), p.deste.end(), rng);
        int n = p.deste.size();
        if(n > 1 && p.deste[n-1] == p.son) swap(p.deste[0], p.deste[n-1]);
    }
    int x = p.deste.back();
    p.deste.pop_back();
    p.son = x;
    return x;
}

inline vector<string> siklar(int x, int& dogru_ix){
    string cevap = havuz[x].cevap;
    int t = 0;
    while(secili[t].id != havuz[x].konu_id) t++;
    vector<string> ayni, diger;
    for(auto i : secili[t].items){
        if(i.cevap != cevap && find(ayni.begin(), ayni.end(), i.cevap) == ayni.end()) ayni.push_back(i.cevap);
    }
    shuffle(ayni.begin(), ayni.end(), rng);
    if(ayni.size() < SIK-1){
        for(auto i : havuz){
            if(i.cevap == cevap) continue;
            if(find(ayni.begin(), ayni.end(), i.cevap) != ayni.end()) continue;
            if(find(diger.begin(), diger.end(), i.cevap) != diger.end()) continue;
            diger.push_back(i.cevap);
        }
        shuffle(diger.begin(), diger.end(), rng);
        for(auto d : diger) ayni.push_back(d);
    }
    vector<string> sik;
    for(int i = 0; i < ayni.size() && i < SIK-1; i++) sik.push_back(ayni[i]);
    dogru_ix = uniform_int_distribution<int>(0, sik.size())(rng);
    sik.insert(sik.begin() + dogru_ix, cevap);
    while(sik.size() < SIK) sik.push_back("—");
    return sik;
}

inline soru yeni_soru(string id){
    int p = bul(id);
    if(!calisiyor || p == -1) return soru();
    oyuncu& o = oyuncular[p];
    int x = cek(o);
    soru q;
    q.ix = x;
    q.sik = siklar(x, q.dogru);
    o.numara++;
    q.no = o.numara;
    q.sahip = o.id;
    o.su = q;
    o.sorulu = true;
    o.bekliyor = false;
    o.gosterim = chrono::steady_clock::now();
    return q;
}

inline bool cevapla(int secim, string id, sonuc& r){
    if(!calisiyor) return false;
    int p = bul(id);
    if(p == -1 || !oyuncular[p].sorulu || oyuncular[p].bekliyor) return false;
    oyuncu& o = oyuncular[p];
    if(secim < 1 || secim > SIK) return false;
    if(chrono::steady_clock::now() - o.gosterim < chrono::milliseconds(KILIT_MS)) return false;
    bool dogru = secim - 1 == o.su.dogru;
    if(dogru){
        o.puan = min(kazan_puan, o.puan + DOGRU_PUAN);
        o.dogru++;
        o.seri++;
        o.en_uzun = max(o.en_uzun, o.seri);
    }
    else{
        o.puan = max(0, o.puan - YANLIS_PUAN);
        o.yanlis++;
        o.seri = 0;
    }
    o.bekliyor = true;
    if(o.puan >= kazan_puan){
        kazanan = p;
        calisiyor = false;
    }
    r.secim = secim;
    r.dogru_secim = o.su.dogru + 1;
    r.dogru = dogru;
    r.oyuncu = o.id;
    r.seri = o.seri;
    r.bitti = kazanan != -1;
    return true;
}
