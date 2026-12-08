#pragma once

#include <bits/stdc++.h>
#include <nlohmann/json.hpp>

#define vvi vector<vector<int>>
#define vi vector<int>
#define pii pair<int,int>
#define MOD 1000000007
#define js nlohmann::ordered_json
#define fs std::filesystem

using namespace std;

inline u16string utf16(string s){
    u16string r;
    int n = s.size();
    int i = 0;
    while(i < n){
        unsigned char c = s[i];
        int k = 0;
        unsigned int cp = 0;
        if(c < 0x80){ cp = c; k = 1; }
        else if(c >= 0xC2 && c <= 0xDF){ cp = c & 0x1F; k = 2; }
        else if(c >= 0xE0 && c <= 0xEF){ cp = c & 0x0F; k = 3; }
        else if(c >= 0xF0 && c <= 0xF4){ cp = c & 0x07; k = 4; }
        bool ok = k > 0 && i + k <= n;
        for(int j = 1; ok && j < k; j++){
            unsigned char d = s[i+j];
            if((d & 0xC0) != 0x80) ok = false;
            else cp = (cp << 6) | (d & 0x3F);
        }
        if(ok && k == 3 && (cp < 0x800 || (cp >= 0xD800 && cp <= 0xDFFF))) ok = false;
        if(ok && k == 4 && (cp < 0x10000 || cp > 0x10FFFF)) ok = false;
        if(!ok){
            r.push_back(0xFFFD);
            i++;
            continue;
        }
        if(cp >= 0x10000){
            cp -= 0x10000;
            r.push_back(0xD800 + (cp >> 10));
            r.push_back(0xDC00 + (cp & 0x3FF));
        }
        else r.push_back(cp);
        i += k;
    }
    return r;
}

inline string utf8(u16string s){
    string r;
    int n = s.size();
    for(int i = 0; i < n; i++){
        unsigned int cp = s[i];
        if(cp >= 0xD800 && cp <= 0xDBFF && i + 1 < n && s[i+1] >= 0xDC00 && s[i+1] <= 0xDFFF){
            cp = 0x10000 + ((cp - 0xD800) << 10) + (s[i+1] - 0xDC00);
            i++;
        }
        else if(cp >= 0xD800 && cp <= 0xDFFF) cp = 0xFFFD;
        if(cp < 0x80) r += (char)cp;
        else if(cp < 0x800){
            r += (char)(0xC0 | (cp >> 6));
            r += (char)(0x80 | (cp & 0x3F));
        }
        else if(cp < 0x10000){
            r += (char)(0xE0 | (cp >> 12));
            r += (char)(0x80 | ((cp >> 6) & 0x3F));
            r += (char)(0x80 | (cp & 0x3F));
        }
        else{
            r += (char)(0xF0 | (cp >> 18));
            r += (char)(0x80 | ((cp >> 12) & 0x3F));
            r += (char)(0x80 | ((cp >> 6) & 0x3F));
            r += (char)(0x80 | (cp & 0x3F));
        }
    }
    return r;
}

inline string url_kodla(string s){
    string r;
    string hex = "0123456789ABCDEF";
    for(auto c : s){
        unsigned char u = c;
        bool saf = (u >= 'A' && u <= 'Z') || (u >= 'a' && u <= 'z') || (u >= '0' && u <= '9') || u == '-' || u == '.' || u == '_' || u == '~';
        if(saf) r += c;
        else{
            r += '%';
            r += hex[u >> 4];
            r += hex[u & 15];
        }
    }
    return r;
}
