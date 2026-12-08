#pragma once

#include "oyun.h"
#include "ayarlar.h"

const string UI_HOST = "hoppel.arayuz";
const string ICERIK_HOST = "hoppel.icerik";

function<void(string)> yolla;
function<void()> pencere_kapat;
bool oyun_bitti_gitti = false;

inline string icerik_url(string yol){
    string r = "https://" + ICERIK_HOST + "/";
    string parca;
    for(auto c : yol){
        if(c == '/'){
            r += url_kodla(parca) + "/";
            parca = "";
        }
        else parca += c;
    }
    return r + url_kodla(parca);
}

inline void gonder(js m){
    yolla(m.dump(-1, ' ', false, js::error_handler_t::replace));
}

inline void baslangic_yolla(){
    js m;
    m["tip"] = "baslangic";
    js liste = js::array();
    for(int i = 0; i < konular.size(); i++){
        js t;
        t["id"] = konular[i].id;
        js ad;
        ad["tr"] = konular[i].tr;
        ad["en"] = konular[i].en;
        t["ad"] = ad;
        t["soruSayisi"] = (int)konular[i].items.size();
        liste.push_back(t);
    }
    m["konular"] = liste;
    m["ayarlar"] = ayar_json(ayar);
    js sesler;
    sesler["dogru"] = icerik_url("sesler/correct.wav");
    sesler["yanlis"] = icerik_url("sesler/wrong.wav");
    sesler["muzik"] = icerik_url("sesler/background.wav");
    m["sesler"] = sesler;
    js kurallar;
    kurallar["dogruPuan"] = DOGRU_PUAN;
    kurallar["yanlisPuan"] = YANLIS_PUAN;
    kurallar["kazanmaPuani"] = ayar.adim * DOGRU_PUAN;
    kurallar["kilitMs"] = KILIT_MS;
    m["kurallar"] = kurallar;
    gonder(m);
}

inline void soru_yolla(soru& q){
    js m;
    m["tip"] = "soru";
    m["no"] = q.no;
    m["konu"] = havuz[q.ix].konu_id;
    m["resim"] = icerik_url(havuz[q.ix].yol);
    m["secenekler"] = q.sik;
    m["oyuncu"] = q.sahip;
    m["hedefPuan"] = kazan_puan;
    m["kilitMs"] = KILIT_MS;
    gonder(m);
}

inline void sonuc_yolla(sonuc& r){
    js m;
    m["tip"] = "sonuc";
    m["secim"] = r.secim;
    m["dogruSecim"] = r.dogru_secim;
    m["dogru"] = r.dogru;
    m["oyuncu"] = r.oyuncu;
    js puanlar = js::object();
    for(int i = 0; i < oyuncular.size(); i++) puanlar[oyuncular[i].id] = oyuncular[i].puan;
    m["puanlar"] = puanlar;
    m["seri"] = r.seri;
    m["bitti"] = r.bitti;
    gonder(m);
}

inline void oyun_bitti_yolla(){
    if(oyun_bitti_gitti) return;
    oyun_bitti_gitti = true;
    js m;
    m["tip"] = "oyunBitti";
    m["kazanan"] = oyuncular[kazanan].id;
    js ist = js::object();
    for(int i = 0; i < oyuncular.size(); i++){
        js o;
        o["puan"] = oyuncular[i].puan;
        o["dogru"] = oyuncular[i].dogru;
        o["yanlis"] = oyuncular[i].yanlis;
        o["enUzunSeri"] = oyuncular[i].en_uzun;
        ist[oyuncular[i].id] = o;
    }
    m["istatistik"] = ist;
    gonder(m);
    durdur();
}

inline void oyunu_baslat(js& m){
    string mod;
    if(m.contains("mod") && !m["mod"].is_null()){
        if(!m["mod"].is_string()) return;
        mod = m["mod"].get<string>();
    }
    set<int> idler;
    if(m.contains("konular") && m["konular"].is_array()){
        for(auto e : m["konular"]){
            int n = 0;
            if(!int_mi(e, n)) n = 0;
            idler.insert(n);
        }
    }
    vector<konu> secilen;
    for(auto k : konular){
        if(idler.count(k.id) && k.items.size() > 0) secilen.push_back(k);
    }
    if(secilen.empty()){
        js h;
        h["tip"] = "hata";
        h["kod"] = "konuYok";
        gonder(h);
        return;
    }
    baslat(mod == "iki", secilen, ayar.adim * DOGRU_PUAN);
    oyun_bitti_gitti = false;
    for(int i = 0; i < oyuncular.size(); i++){
        soru q = yeni_soru(oyuncular[i].id);
        soru_yolla(q);
    }
}

inline bool yazi_al(js& m, string ad, string& s){
    s = "";
    if(!m.contains(ad)) return true;
    return yazi_mi(m[ad], s);
}

inline bool sayi_al(js& m, string ad, int& n){
    n = 0;
    if(!m.contains(ad) || m[ad].is_null()) return true;
    return int_mi(m[ad], n);
}

inline void mesaj_al(string metin){
    js m = js::parse(metin, nullptr, false);
    if(m.is_discarded() || !m.is_object()) return;
    if(!m.contains("tip") || !m["tip"].is_string()) return;
    string tip = m["tip"].get<string>();
    if(tip == "hazir") baslangic_yolla();
    else if(tip == "oyunuBaslat") oyunu_baslat(m);
    else if(tip == "cevap"){
        int secim;
        string kim;
        if(!sayi_al(m, "secim", secim) || !yazi_al(m, "oyuncu", kim)) return;
        sonuc r;
        if(cevapla(secim, kim, r)) sonuc_yolla(r);
    }
    else if(tip == "devam"){
        string kim;
        if(kazanan != -1){
            oyun_bitti_yolla();
            return;
        }
        if(!yazi_al(m, "oyuncu", kim)) return;
        if(calisiyor && bekliyor_mu(kim)){
            soru q = yeni_soru(kim);
            soru_yolla(q);
        }
    }
    else if(tip == "ayarlar"){
        if(m.contains("ayarlar") && m["ayarlar"].is_object()) ayar_uygula(m["ayarlar"]);
    }
    else if(tip == "anaMenu") durdur();
    else if(tip == "tamEkran"){
        ayar.tam_ekran = !ayar.tam_ekran;
        tam_ekran_yap(ayar.tam_ekran);
        ayar_kaydet();
        js a;
        a["tip"] = "ayarlar";
        a["ayarlar"] = ayar_json(ayar);
        gonder(a);
    }
    else if(tip == "cikis") pencere_kapat();
}
