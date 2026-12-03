/// C# köprüsü. Mesaj biçimi ENTEGRASYON.md dosyasında anlatılıyor.
///   Arayüz → C#: window.chrome.webview.postMessage({tip: ..., ...})
///   C# → Arayüz: CoreWebView2.PostWebMessageAsJson(json)  → "message" olayı
library;

import 'dart:convert';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';

import 'mock.dart';

typedef MessageHandler = void Function(Map<String, dynamic> message);

abstract class Bridge {
  MessageHandler? onMessage;
  void send(Map<String, Object?> message);
  bool get isMock => false;

  /// WebView2 içindeysek gerçek köprü, adreste ?mock varsa sahte köprü, yoksa null.
  static Bridge? connect({required bool mock}) {
    if (mock) return MockBridge();
    final webview = _webview;
    return webview == null ? null : _WebViewBridge(webview);
  }

  static JSObject? get _webview {
    final chrome = globalContext['chrome'];
    if (chrome == null || chrome.isUndefinedOrNull) return null;
    final webview = (chrome as JSObject)['webview'];
    if (webview == null || webview.isUndefinedOrNull) return null;
    return webview as JSObject;
  }
}

class _WebViewBridge extends Bridge {
  _WebViewBridge(this._webview) {
    _webview.callMethod(
      'addEventListener'.toJS,
      'message'.toJS,
      ((JSObject event) {
        final data = event['data'];
        if (data == null) return;
        final text = (globalContext['JSON'] as JSObject).callMethod<JSString>('stringify'.toJS, data).toDart;
        final decoded = jsonDecode(text);
        if (decoded is Map<String, dynamic>) onMessage?.call(decoded);
      }).toJS,
    );
  }

  final JSObject _webview;

  @override
  void send(Map<String, Object?> message) {
    _webview.callMethod('postMessage'.toJS, message.jsify());
  }
}
