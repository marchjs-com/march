`unused(loc, used)`, bir dilin iletilerinde bulunan ama kodunun hiç istemediği anahtarları listeler. Bunlar eskimiş
çevirilerdir: bir özellik kaldırılınca ya da bir anahtarın adı değişince geride kalan metinler. Uygulamanın gerçekten
kullandığı anahtarları verirsin, o da gerisini döndürür; böylece onları çeviri dosyalarından silebilirsin.

## Ne zaman kullanılır

- Temizlik betiği ya da CI denetimi: uygulamayı çalıştır (ya da kaynaktan çıkardığın anahtar listesini ver), artık
  gereksiz olanları raporla.
- Tersi, yani kodun istediği ama dilin sahip olmadığı anahtarlar, aynı modüldeki `missing()` ile bulunur.
- Çalışma zamanında ileti silmek için değil: hangi anahtarların düşeceğini bildikten sonra
  `removeMessages(loc, keys)` kullan.

## Nasıl çalışır

`unused` uygulamanı izlemez. İki kümeyi karşılaştırır: `loc` için saklı anahtarlar (`messages()` ve yüklenen paketlerin
koyduğu) ile verdiğin `used` anahtarları; saklı olup `used`'da olmayanlar, katalogdaki sırayla döner. İletisi olmayan
dil `[]` verir. Reaktif olmayan düz bir anlık görüntüdür; ilgilendiğin ekranlar çizildikten sonra çağır ya da bir kaynak
taramasından tam bir liste ver.

## Parametreler

- `loc` — incelenecek dil (`"tr"`).
- `used` — kullanımda olan anahtarların herhangi bir dolaşılabilir kümesi (dizi, `Set`).

## Dönüş değeri

`loc`'ta bulunan ve `used`'da olmayan anahtarların `string[]` listesi.

## Örnek

```ts
import { messages, unused } from "march/i18n";

messages("tr", { "save": "Kaydet", "cancel": "Vazgeç", "old.banner": "Eski afiş" });

// keys your code references, e.g. collected by a build script
const used = new Set(["save", "cancel"]);

console.log(unused("tr", used)); // ["old.banner"]
```

## Sık yapılan hatalar

- Yalnızca açık olan ekranın anahtarlarını vermek: öbür sayfaların bütün anahtarları kullanılmıyor diye raporlanır. Tam
  liste ver.
- Henüz yüklenmemiş bir dil için çağırmak: iletileri bellekte olmadığından sonuç boştur.
- Anahtarlar dinamik kurulduğunda (`t("status." + code)`) sonucu silinebilir saymak: bunlar statik anahtar listesinde
  hiç görünmez.
