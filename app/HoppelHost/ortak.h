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

u16string utf16(string s);
string utf8(u16string s);
string url_kodla(string s);
