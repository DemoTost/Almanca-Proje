#include <bits/stdc++.h>

#include "ortak.h"
#include "paket.h"

inline int calistir(vector<string>& args){
    if(args.size() < 4){
        cout << "Kullanim: paketle <Hoppel.exe> <cikti.exe> <ad=klasor> [<ad=klasor> ...]" << endl;
        return 2;
    }
    vector<pair<string, fs::path>> kaynaklar;
    for(int i = 3; i < args.size(); i++){
        int p = args[i].find('=');
        if(p <= 0){
            cout << "Hatali arguman: " << args[i] << endl;
            return 2;
        }
        kaynaklar.push_back({args[i].substr(0, p), fs::u8path(args[i].substr(p+1))});
    }
    string hata;
    if(!paketle(fs::u8path(args[1]), fs::u8path(args[2]), kaynaklar, hata)){
        cout << hata << endl;
        return 1;
    }
    cout << "Hazir: " << args[2] << endl;

    return 0;
}

#ifdef _WIN32
int wmain(int argc, wchar_t* argv[]) {
    vector<string> args;
    for(int i = 0; i < argc; i++) args.push_back(utf8(u16string(argv[i], argv[i] + wcslen(argv[i]))));
    return calistir(args);
}
#else
int32_t main(int argc, char* argv[]) {
    vector<string> args;
    for(int i = 0; i < argc; i++) args.push_back(argv[i]);
    return calistir(args);
}
#endif
