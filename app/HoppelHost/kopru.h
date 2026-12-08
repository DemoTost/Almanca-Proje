#pragma once

#include "ortak.h"
#include "oyun.h"
#include "ayarlar.h"

const string UI_HOST = "hoppel.arayuz";
const string ICERIK_HOST = "hoppel.icerik";

extern bool oyun_bitti_gitti;

void yolla(string s);//main.cpp
void pencere_kapat();//main.cpp

string icerik_url(string yol);
void gonder(js m);
void baslangic_yolla();
void soru_yolla(soru& q);
void sonuc_yolla(sonuc& r);
void oyun_bitti_yolla();
void oyunu_baslat(js& m);
bool yazi_al(js& m, string ad, string& s);
bool sayi_al(js& m, string ad, int& n);
void mesaj_al(string metin);
