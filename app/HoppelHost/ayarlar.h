#pragma once

#include "ortak.h"

const int TUS_SAYISI = 6;

vector<vector<string>> varsayilan_tuslar();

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
        vi konular = {1, 2, 3, 4, 5, 6};
        bool konular_yok = false;
};

extern ayarlar ayar;
extern fs::path ayar_yolu;//bak
extern int adimlar[6];

void tam_ekran_ayarla(bool ac);//main.cpp

string font_duzelt(string f);
int yuzde_duzelt(int v);
int adim_duzelt(int a);
bool int_mi(js& x, int& v);
bool sayi_mi(js& x, int& v);
bool yazi_mi(js& x, string& s);
bool mantik_mi(js& x, bool& b);
bool ayar_oku(js& j, ayarlar& s);
js ayar_json(ayarlar& s);
void ayar_kaydet();
void ayar_yukle();
void ayar_uygula(js& a);
