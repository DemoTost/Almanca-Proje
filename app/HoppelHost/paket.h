#pragma once

#include "ortak.h"

typedef unsigned long long u64;

const string PAKET_IMZA = "HOPPELPK";
const int PAKET_SON = 24;

u64 paket_hash = 14695981039346656037ULL;

inline void yaz_u64(ostream& o, u64 x){
    char b[8];
    for(int i = 0; i < 8; i++) b[i] = (char)((x >> (8*i)) & 255);
    o.write(b, 8);
}

inline u64 oku_sayi(istream& f, int bayt){
    unsigned char b[8] = {0};
    f.read((char*)b, bayt);
    u64 x = 0;
    for(int i = bayt-1; i >= 0; i--) x = (x << 8) | b[i];
    return x;
}

inline void yaz_veri(ostream& o, const char* p, u64 n){
    o.write(p, n);
    for(u64 i = 0; i < n; i++){
        paket_hash ^= (unsigned char)p[i];
        paket_hash *= 1099511628211ULL;
    }
}

inline void yaz_sayi(ostream& o, u64 x, int bayt){
    char b[8];
    for(int i = 0; i < bayt; i++) b[i] = (char)((x >> (8*i)) & 255);
    yaz_veri(o, b, bayt);
}

inline bool paketle(fs::path exe, fs::path cikti, vector<pair<string, fs::path>>& kaynaklar, string& hata){
    vector<pair<string, fs::path>> dosyalar;
    error_code ec;
    for(auto k : kaynaklar){
        if(!fs::is_directory(k.second, ec)){
            hata = "Klasor yok: " + k.second.u8string();
            return false;
        }
        for(auto e : fs::recursive_directory_iterator(k.second, ec)){
            error_code ec2;
            if(!e.is_regular_file(ec2)) continue;
            string rel = fs::relative(e.path(), k.second, ec2).generic_u8string();
            dosyalar.push_back({k.first + "/" + rel, e.path()});
        }
    }
    sort(dosyalar.begin(), dosyalar.end());
    ofstream o(cikti, ios::binary);
    if(!o){
        hata = "Yazilamadi: " + cikti.u8string();
        return false;
    }
    ifstream x(exe, ios::binary);
    if(!x){
        hata = "Okunamadi: " + exe.u8string();
        return false;
    }
    o << x.rdbuf();
    paket_hash = 14695981039346656037ULL;
    u64 basla = o.tellp();
    vector<char> tampon(1 << 20);
    for(auto d : dosyalar){
        ifstream f(d.second, ios::binary);
        if(!f){
            hata = "Okunamadi: " + d.second.u8string();
            return false;
        }
        u64 boy = fs::file_size(d.second, ec);
        yaz_sayi(o, d.first.size(), 4);
        yaz_veri(o, d.first.data(), d.first.size());
        yaz_sayi(o, boy, 8);
        u64 kalan = boy;
        while(kalan > 0){
            u64 n = min<u64>(kalan, tampon.size());
            f.read(tampon.data(), n);
            if((u64)f.gcount() != n){
                hata = "Okunamadi: " + d.second.u8string();
                return false;
            }
            yaz_veri(o, tampon.data(), n);
            kalan -= n;
        }
    }
    u64 uzun = (u64)o.tellp() - basla;
    o.write(PAKET_IMZA.data(), 8);
    yaz_u64(o, uzun);
    yaz_u64(o, paket_hash);
    o.flush();
    if(!o){
        hata = "Yazma hatasi: " + cikti.u8string();
        return false;
    }
    return true;
}

inline bool paket_var(fs::path exe, u64& basla, u64& uzun, u64& imza){
    error_code ec;
    u64 boy = fs::file_size(exe, ec);
    if(ec || boy < PAKET_SON) return false;
    ifstream f(exe, ios::binary);
    if(!f) return false;
    f.seekg(boy - PAKET_SON);
    char m[8];
    f.read(m, 8);
    if(string(m, 8) != PAKET_IMZA) return false;
    uzun = oku_sayi(f, 8);
    imza = oku_sayi(f, 8);
    if(uzun > boy - PAKET_SON) return false;
    basla = boy - PAKET_SON - uzun;
    return true;
}

inline bool guvenli_yol(string rel){
    if(rel.empty() || rel[0] == '/' || rel.find(':') != string::npos || rel.find('\\') != string::npos) return false;
    string parca;
    rel += "/";
    for(auto c : rel){
        if(c == '/'){
            if(parca == ".." || parca.empty()) return false;
            parca = "";
        }
        else parca += c;
    }
    return true;
}

inline bool paketi_ac(fs::path exe, fs::path hedef, string& hata){
    u64 basla, uzun, imza;
    if(!paket_var(exe, basla, uzun, imza)){
        hata = "Paket yok";
        return false;
    }
    ifstream f(exe, ios::binary);
    f.seekg(basla);
    u64 bitis = basla + uzun;
    vector<char> tampon(1 << 20);
    while((u64)f.tellg() < bitis){
        u64 n = oku_sayi(f, 4);
        string rel(n, 0);
        f.read(&rel[0], n);
        u64 boy = oku_sayi(f, 8);
        if(!f || !guvenli_yol(rel)){
            hata = "Paket bozuk";
            return false;
        }
        fs::path yol = hedef / fs::u8path(rel);
        error_code ec;
        fs::create_directories(yol.parent_path(), ec);
        ofstream o(yol, ios::binary);
        if(!o){
            hata = "Yazilamadi: " + yol.u8string();
            return false;
        }
        u64 kalan = boy;
        while(kalan > 0){
            u64 k = min<u64>(kalan, tampon.size());
            f.read(tampon.data(), k);
            if((u64)f.gcount() != k){
                hata = "Paket bozuk";
                return false;
            }
            o.write(tampon.data(), k);
            kalan -= k;
        }
        o.close();
        if(!o){
            hata = "Yazma hatasi: " + yol.u8string();
            return false;
        }
    }
    return true;
}

inline bool taban_bul(fs::path exe, fs::path gecici, fs::path& taban, string& hata){
    u64 basla, uzun, imza;
    if(!paket_var(exe, basla, uzun, imza)){
        taban = exe.parent_path();
        return true;
    }
    char hex[20];
    snprintf(hex, sizeof(hex), "%016llx", imza);
    fs::path ana = gecici / "Hoppel";
    fs::path dizin = ana / hex;
    fs::path isaret = dizin / "tamam.txt";
    error_code ec;
    if(fs::exists(isaret, ec)){
        taban = dizin;
        return true;
    }
    fs::remove_all(dizin, ec);
    fs::path gec = ana / (string(hex) + ".gecici" + to_string(chrono::steady_clock::now().time_since_epoch().count()));
    if(!paketi_ac(exe, gec, hata)){
        fs::remove_all(gec, ec);
        return false;
    }
    ofstream(gec / "tamam.txt") << "tamam";
    fs::rename(gec, dizin, ec);
    if(ec){
        fs::remove_all(gec, ec);
        if(!fs::exists(isaret, ec)){
            hata = "Paket acilamadi: " + dizin.u8string();
            return false;
        }
    }
    taban = dizin;
    return true;
}
