cmake_minimum_required(VERSION 3.21)
project(Hoppel LANGUAGES CXX)

if(NOT MSVC)
  message(FATAL_ERROR "Hoppel Windows'ta Visual Studio (MSVC) ile derlenir.")
endif()
enable_language(RC)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

# Sabit CRT (/MT): WebView2LoaderStatic.lib de /MT ile derli; tek exe, ek DLL yok.
# Debug'ta da /MT kullanilir, bu yuzden _DEBUG yerine HOPPEL_DEBUG tanimlanir.
set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded")
set(CMAKE_CXX_FLAGS_DEBUG "/Od /Zi")
set(CMAKE_RUNTIME_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/bin/$<CONFIG>")

set(WEBVIEW2_SURUM "1.0.4370.26")
set(WEBVIEW2_SHA256 "1c0dacac84b70109b3fd42f90c53a0ba942abc3a87590d7a4e0ccd86e4a06cf4")
set(WIL_SURUM "1.0.240803.1")
set(WIL_SHA256 "fbc8f63269c99bc551e41e48d258b9f011bbf4a5c3fa3f706307d5ebcf70b087")
set(JSON_SURUM "3.11.3")
set(JSON_SHA256 "9bea4c8066ef4a1c206b2be5a36302f8926f7fdc6087af5d20b417d0cf103ea6")

set(DEPS "${CMAKE_BINARY_DIR}/deps")

function(nuget_indir ad surum sha hedef)
  string(TOLOWER "${ad}" kucuk)
  set(zip "${DEPS}/${ad}.${surum}.zip")
  set(dizin "${DEPS}/${ad}.${surum}")
  if(NOT EXISTS "${dizin}/.tamam")
    message(STATUS "${ad} ${surum} indiriliyor...")
    file(DOWNLOAD "https://api.nuget.org/v3-flatcontainer/${kucuk}/${surum}/${kucuk}.${surum}.nupkg" "${zip}"
         EXPECTED_HASH SHA256=${sha} TLS_VERIFY ON STATUS durum)
    list(GET durum 0 kod)
    if(NOT kod EQUAL 0)
      file(REMOVE "${zip}")
      message(FATAL_ERROR "${ad} indirilemedi: ${durum}")
    endif()
    file(REMOVE_RECURSE "${dizin}")
    file(ARCHIVE_EXTRACT INPUT "${zip}" DESTINATION "${dizin}")
    file(WRITE "${dizin}/.tamam" "")
  endif()
  set(${hedef} "${dizin}" PARENT_SCOPE)
endfunction()

nuget_indir(Microsoft.Web.WebView2 ${WEBVIEW2_SURUM} ${WEBVIEW2_SHA256} WEBVIEW2_DIZIN)
nuget_indir(Microsoft.Windows.ImplementationLibrary ${WIL_SURUM} ${WIL_SHA256} WIL_DIZIN)

if(NOT EXISTS "${DEPS}/nlohmann/json.hpp")
  message(STATUS "nlohmann/json ${JSON_SURUM} indiriliyor...")
  file(DOWNLOAD "https://github.com/nlohmann/json/releases/download/v${JSON_SURUM}/json.hpp" "${DEPS}/nlohmann/json.hpp"
       EXPECTED_HASH SHA256=${JSON_SHA256} TLS_VERIFY ON STATUS durum)
  list(GET durum 0 kod)
  if(NOT kod EQUAL 0)
    file(REMOVE "${DEPS}/nlohmann/json.hpp")
    message(FATAL_ERROR "nlohmann/json indirilemedi: ${durum}")
  endif()
endif()

if(CMAKE_SYSTEM_PROCESSOR MATCHES "ARM64|arm64|aarch64")
  set(MIMARI arm64)
elseif(CMAKE_SIZEOF_VOID_P EQUAL 8)
  set(MIMARI x64)
else()
  set(MIMARI x86)
endif()

get_filename_component(PROJE "${CMAKE_CURRENT_SOURCE_DIR}/../.." ABSOLUTE)
set(UI_KAYNAK "${PROJE}/app/frontend/build")
set(SORULAR_KAYNAK "${PROJE}/game/sorular/de")
set(SESLER_KAYNAK "${PROJE}/game/sesler")
set(DIST "${PROJE}/app/dist")

set(ORTAK_DIZINLER "${CMAKE_CURRENT_SOURCE_DIR}/uyumluluk" "${DEPS}")
set(ORTAK_SECENEKLER /utf-8 /W3 /wd4018 /wd4244 /wd4267 /EHsc /permissive- /Zc:__cplusplus)

add_executable(hoppel WIN32 main.cpp ortak.cpp oyun.cpp ayarlar.cpp kopru.cpp paket.cpp hoppel.rc)
set_target_properties(hoppel PROPERTIES OUTPUT_NAME Hoppel)
target_include_directories(hoppel PRIVATE ${ORTAK_DIZINLER} "${CMAKE_CURRENT_SOURCE_DIR}")
target_include_directories(hoppel SYSTEM PRIVATE "${WEBVIEW2_DIZIN}/build/native/include" "${WIL_DIZIN}/include")
target_compile_definitions(hoppel PRIVATE UNICODE _UNICODE WIN32_LEAN_AND_MEAN NOMINMAX $<$<CONFIG:Debug>:HOPPEL_DEBUG>)
target_compile_options(hoppel PRIVATE ${ORTAK_SECENEKLER})
target_link_options(hoppel PRIVATE /MANIFEST:NO)
target_link_libraries(hoppel PRIVATE "${WEBVIEW2_DIZIN}/build/native/${MIMARI}/WebView2LoaderStatic.lib"
                      version ole32 shell32 shlwapi advapi32 user32 uuid)

foreach(kopya "ui|${UI_KAYNAK}" "icerik/sorular/de|${SORULAR_KAYNAK}" "icerik/sesler|${SESLER_KAYNAK}")
  string(REPLACE "|" ";" parca "${kopya}")
  list(GET parca 0 hedef_ad)
  list(GET parca 1 kaynak)
  add_custom_command(TARGET hoppel POST_BUILD
    COMMAND ${CMAKE_COMMAND} "-DKAYNAK=${kaynak}" "-DHEDEF=$<TARGET_FILE_DIR:hoppel>/${hedef_ad}"
            -P "${CMAKE_CURRENT_SOURCE_DIR}/kopyala.cmake"
    VERBATIM)
endforeach()

add_executable(paketle paketle.cpp paket.cpp ortak.cpp)
target_include_directories(paketle PRIVATE ${ORTAK_DIZINLER} "${CMAKE_CURRENT_SOURCE_DIR}")
target_compile_options(paketle PRIVATE ${ORTAK_SECENEKLER})

# Tek dosya: Hoppel.exe + ui + icerik -> app/dist/Hoppel.exe
add_custom_target(tek_dosya
  COMMAND ${CMAKE_COMMAND} -E make_directory "${DIST}"
  COMMAND paketle "$<TARGET_FILE:hoppel>" "${DIST}/Hoppel.exe"
          "ui=${UI_KAYNAK}" "icerik/sorular/de=${SORULAR_KAYNAK}" "icerik/sesler=${SESLER_KAYNAK}"
  VERBATIM)
add_dependencies(tek_dosya hoppel paketle)
