`disposeClipboard()` pano yöneticisini kapatır. Yönetici kopyala-yapıştır işlerini (metin, HTML, görsel), düğme geri
bildirimi için "kopyalandı" bayrağını ve kısa bir kopyalama geçmişini sarar. `disposeClipboard()` zamanlayıcısını durdurur
ve örneği unutur. Bir şey döndürmez.

## Ne zaman kullanılır

- Test temizliği: bir testin kopyalama geçmişi diğerinde görünmesin.
- Oturum bitince kullanıcının uygulama içinde kopyaladıklarını temizlemek. İşletim sisteminin panosuna dokunmadığını unutma.
- `resetMs` ya da `historySize` değiştirmek: **configureClipboard** senin yerine dispose eder.

## Nasıl çalışır

Pano yöneticisinin belgeye bağlı kendi dinleyicisi yoktur. `dispose`, `copied()`'ı false'a döndüren zamanlayıcıyı iptal eder;
örnek atılınca `history()` unutulur. Sistem panosu okunmaz ya da temizlenmez. `onPaste(el, fn)` ile eklediğin yapıştırma
işleyicileri kendi öğelerine ve onları kuran sahibe bağlıdır; bu çağrıyla kaldırılmaz. Sonraki `clipboard()` çağrısı
boş geçmişli ve `copied()` false olan yeni bir yönetici kurar.

## Örnek

```ts
import { clipboard, disposeClipboard } from "march/managers";

await clipboard().copy("token-123");
console.log(clipboard().history().length);  // 1

disposeClipboard();

console.log(clipboard().history().length);  // 0: a fresh instance
```

## Sık yapılan hatalar

- Kullanıcının gerçek panosunu temizlemesini beklemek: yalnızca March'ın kendi geçmişini unutur.
- Dispose boyunca `const c = clipboard()` tutmak: eski nesne çalışır ama artık `clipboard()` ile aynı değildir.
