`disposeFocus()` odak yöneticisini kapatır. Odak yöneticisi kullanıcının klavyeyle mi gezindiğini izler (odak halkalarını
göstermek için), diyaloglar için odak tuzaklarını tutar ve odağın nereye dönmesi gerektiğini hatırlar. `disposeFocus()`
belge dinleyicilerini kaldırır ve etkin her tuzağı sonlandırır. Bir şey döndürmez.

## Ne zaman kullanılır

- Test temizliği: bir testin açık bıraktığı tuzak sonraki testte odağı geri çeker.
- Açık kalan bir sayfadan gömülü uygulamayı kaldırmak.
- `markRoot` değerini değiştirmek: **configureFocus** senin yerine dispose eder.

## Nasıl çalışır

Belge dinleyicilerini (`keydown`, `pointerdown`, `mousedown`, `focusin`) kaldırır, tuzak yığınını boşaltır ve `<html>`'deki
`data-m-focus-visible` özniteliğini siler. Tuzaklar odağı geri **vermeden** bırakılır: `release()`'in aksine hiçbir şey
geri yüklenmez, odak olduğu yerde kalır. Öğeler sıradan DOM olarak çalışmaya devam eder; yalnızca hapsetme ve klavye/işaretçi
algılaması durur. `focus.roving(...)` ile kurulan gezinmeler onları kuran sahibe bağlıdır, dokunulmaz. Sonraki
`focus.visible()` ya da `focus.trap()` çağrısı yeni yönetici kurar.

## Örnek

```ts
import { focus, disposeFocus } from "march/managers";

const release = focus.trap(dialogEl);   // Tab now stays inside the dialog
console.log(focus.trapped());           // true

disposeFocus();                         // trap ended, no focus restore

console.log(focus.trapped());           // false: a new instance with no traps
release();                              // harmless: it belongs to the old instance
```

## Sık yapılan hatalar

- Bir diyaloğun tuzağını kapatmak için kullanmak: o tuzağın `release()`'ini çağır (odağı da geri verir).
- Diyaloğun temizliğinden çağırmak: açık olan diğer tüm diyalogların tuzaklarını da sonlandırır.
