#pragma once

#include "ortak.h"

typedef unsigned long long u64;

const string PAKET_IMZA = "HOPPELPK";
const int PAKET_SON = 24;

extern u64 paket_hash;

void yaz_u64(ostream& o, u64 x);
u64 oku_sayi(istream& f, int bayt);
void yaz_veri(ostream& o, const char* p, u64 n);
void yaz_sayi(ostream& o, u64 x, int bayt);
bool paketle(fs::path exe, fs::path cikti, vector<pair<string, fs::path>>& kaynaklar, string& hata);
bool paket_var(fs::path exe, u64& basla, u64& uzun, u64& imza);
bool guvenli_yol(string rel);
bool paketi_ac(fs::path exe, fs::path hedef, string& hata);
bool taban_bul(fs::path exe, fs::path gecici, fs::path& taban, string& hata);
