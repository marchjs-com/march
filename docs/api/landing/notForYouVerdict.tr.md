`notForYouVerdict`, `NotForYou`'nun varsayılan sonuç cümlesini yazar: ziyaretçinin "sizin için değil" ifadelerinden kaç
tanesinin üstünü çizdiğini özetleyen, listenin altındaki satır. Kendi `verdict`'inizi vermezseniz `NotForYou` onu kullanır.
Dışa aktarılmasının nedeni, özel bir `verdict`'in içinde sözcüklerini yeniden kullanabilmeniz (örneğin ona bir şey eklemek
için) ya da aynı cümleyi başka bir yerde göstermenizdir.

## Ne zaman kullanılır

- Olağan durumlarda standart ifadeyi koruyan özel bir sonuç:
  `verdict={(n, total) => n === total ? "Aramıza hoş geldin" : notForYouVerdict(n, total)}`.
- Testlerde cümleyi okumak: `notForYouVerdict(0, 4)`.
- Normal durumda gerekmez; `NotForYou` onu zaten çağırır.

## Nasıl çalışır

Üstü çizilen satır sayısı `n` ile toplam satır sayısı `total` değerlerini alır ve çevrilmiş bir metin döndürür (bloğun geri
kalanı gibi etkin dili kullanır):

- `n` 0: "Strike out the lines that are not you." (bir yönlendirme).
- `n`, `total` ya da daha fazla: "None of these is you. Good: read on."
- arası her durum: "2 of 4 still apply. Worth a closer look before you decide." (`total` içinden `total - n`).

Metin işlevi çağırdığınız anda üretilir; `NotForYou` içinde her dokunuştan sonra yeniden çağrılır, yani hep günceldir.

## Parametreler

- `n` — kaç satırın üstü çizili.
- `total` — toplam kaç satır var.

## Dönüş değeri

Etkin dilde bir `string`.

## Örnek

```tsx
import { NotForYou, notForYouVerdict } from "march/landing";

console.log(notForYouVerdict(0, 4)); // "Strike out the lines that are not you."
console.log(notForYouVerdict(2, 4)); // "2 of 4 still apply. Worth a closer look before you decide."
console.log(notForYouVerdict(4, 4)); // "None of these is you. Good: read on."

function Block() {
  return <NotForYou
    check
    items={[{ text: "You need a desktop app" }, { text: "You need on-premise hosting" }]}
    // keep the standard wording, add a call to action when nothing applies
    verdict={(n, total) => n === total ? <a href="/start">Nothing applies: start free</a> : notForYouVerdict(n, total)}
  />;
}
```

## Sık yapılan hatalar

- Hâlâ geçerli olan satırların sayısını vermek: ilk bağımsız değişken üstü çizilen satırlardır, kalanlar değil.
- HTML beklemek: düz metin döndürür.
- Dili sonradan değişen bir sayfada onu modül yüklenirken bir kez çağırmak: gösterildiği yerde çağırın ki dili izlesin.
