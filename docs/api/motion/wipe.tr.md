`wipe`, bir sayfa geçişi stilidir: yeni sayfa, ekran boyunca süpüren düz bir kenarla ortaya çıkar; eski sayfayı bir silecek
çekiyormuş gibi. İleri giderken satır sonu kenarından (soldan sağa dillerde sağ kenar) girer, geri giderken satır başından
girer; sağdan sola dillerde kendini aynalar. Bir kez kaydedip bir rotada adını yazdığın hazır bir `PageVariant` nesnesidir.

## Ne zaman kullanılır

- Birbirini izleyen sayfalar arasında temiz, yönlü bir değişim (bir akışın adımları, sonraki / önceki makale): `wipe`.
- Kullanıcının tıkladığı yerden büyüyen bir şey: `circle` ya da `morphPage`.
- Eski sayfanın üstüne derinlikle oturan bir sayfa: `stack`; 3B dönüş: `cube` ya da `flipPage`.
- Kayıt gerektirmeyen düz solma ya da kayma: `pageTransitions({ type: "fade" })`.

## Nasıl çalışır

`wipe`, `{ name: "wipe", frames }` biçimindedir. `usePageTransitions(wipe)` ile kaydedilip yönlendirici geçişi
`pageTransitions()` ile açılana kadar hiçbir şey yapmaz. Kullanmasını istediğin rotalar `meta: { transition: "wipe" }`
verir.

Sayfalar değişirken gelen sayfa üstte (`z-index: 2`) gösterilir ve sürgülü kapı gibi açılan bir `clip-path` ile kırpılır:
başta yeni sayfadan hiçbir şey görünmez, sonda hepsi görünür. Giden sayfa altta durur ve yalnızca örtülür. Animasyon yalnızca
bir kırpma olduğu için yeni sayfa kaymaz ya da ölçeklenmez; içeriği yerleşimini korur. Geri giderken silme karşı kenardan
başlar; böylece geri, ileri hareketin tersi gibi hissedilir. RTL'de kenarlar yer değiştirir.

Her sayfa geçişi gibi bir motor animasyonudur: genel hız, "hepsini duraklat", ağır çekim ve azaltılmış hareket (geçiş
anlıktır) geçerlidir. Süre ve yavaşlama eğrisi `pageTransitions()` ya da rotanın `meta.transition` değerinden gelir
(nesne biçimi `{ type: "wipe", duration: 500 }` kullanılabilir).

## Örnek

```ts
import { createRouter } from "march/router";
import { pageTransitions, usePageTransitions, wipe } from "march/motion";

createRouter({
  routes: [
    { path: "/", load: () => import("./Home"), meta: { transition: "wipe" } },
    // An object form gives this route its own timing.
    { path: "/pricing", load: () => import("./Pricing"), meta: { transition: { type: "wipe", duration: 600 } } },
  ],
});

usePageTransitions(wipe); // register the style once
pageTransitions();        // turn page transitions on
```

## Sık yapılan hatalar

- `meta.transition: "wipe"` yazıp `usePageTransitions(wipe)` çağırmamak: ad bilinmez, yönlendirici bunun yerine kayma
  oynatır.
- Eski sayfanın canlandırılmasını beklemek: yalnızca yeni sayfa kırpılır; eski sayfa örtülene kadar yerinde kalır.
