#pragma once

#include "ortak.h"

const int DOGRU_PUAN = 5;
const int YANLIS_PUAN = 5;
const int VARSAYILAN_PUAN = 100;
const int SECENEK = 3;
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
        vector<string> secenek;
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

extern string adlar[11][2];
extern string uzantilar[6];

extern vector<konu> konular;
extern vector<konu> secili;
extern vector<item> havuz;
extern vector<oyuncu> oyuncular;
extern int kazan_puan;
extern int kazanan;
extern bool calisiyor;
extern bool iki_kisilik;
extern mt19937 rng;

string kucult(string s);
bool bosluk(char c);
string kirp(string s);
string uzanti(string ad);
string uzantisiz(string ad);
void konulari_yukle(fs::path icerik);
void baslat(bool iki, vector<konu>& secilen, int puan);
void durdur();
int bul(string id);
bool bekliyor_mu(string id);
int cek(oyuncu& p);
vector<string> secenekler(int x, int& dogru_ix);
soru yeni_soru(string id);
bool cevapla(int secim, string id, sonuc& r);
