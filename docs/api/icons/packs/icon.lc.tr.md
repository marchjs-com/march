`icon(ref)`, bir ikon adını herhangi bir `icon` prop'una verebileceğin ikon nesnesine çevirir: `icon("user")` (March
seti), `icon("lucide:user")` ya da `icon("tabler:chart-bar")` (kayıtlı paket). Ad yalnızca çalışma zamanında biliniyorsa
(veritabanı, yapılandırma dosyası, kullanıcı seçimi) ya da dış bir setten ikonu tek tek içe aktarmadan almak
istiyorsan kullan.

## Ne zaman kullanılır

- İkon adı veri olarak geliyor: **icon**.
- İkonu yazarken biliyorsun: doğrudan içe aktar (`import { user } from "march/icons/lucide"` ya da `march/icons`);
  paket en küçük olur. March derleyicisi ikon prop'una yazılan sabit adı da böyle bir içe aktarmaya çevirir.
- Yalnızca ikonun var olup olmadığını öğrenmek ya da reaktif kapsam dışında kullanmak istiyorsun: **loadIcon**.
- Paket henüz kayıtlı değil: önce `registerIconPack` çağır.

## Nasıl çalışır

`ref`, `"ad"` ya da `"paket:ad"` biçimindedir; ilk `:`'dan önceki kısım paket kimliğidir (önek yoksa March seti). Fonksiyon
o paketin `resolve(name)`'ini bir kez çağırır ve cevabı ad başına bir sinyalde saklar. Birçok paket ikonlarını tembel
yükler, bu yüzden `resolve` bir söz (promise) döndürebilir: ikon gelene kadar `icon()` boş bir ikon (şekilsiz tanım)
döndürür, hiçbir şey çizilmez; sinyal okunduğu için ikonu çizen yer, ikon gelince kendiliğinden güncellenir. Bu yüzden
izlenebildiği bir yerde çağır (JSX, getter, `computed`, `effect`); modül yüklenirken bir kez değil.

Diğer davranışlar:

- Boş ya da `undefined` ref boş ikon verir.
- Kayıtlı olmayan paket boş ikon verir ve daha sonra herhangi bir paket kaydedilince yeniden sorulur; kayıt sırası fark
  etmez.
- Paketin tanımadığı ad kalıcı olarak boş ikona oturur: hata fırlatılmaz.
- Başarısız tembel yükleme (ağ hatası) önbelleğe alınmaz: ikon boş kalır ve sonraki çağrı pakete yeniden sorar.
- March seti hem `"arrow-left"` hem `"arrowLeft"` kabul eder.

## Parametreler

- `ref` — `"user"`, `"lucide:user"`, `"tabler:chart-bar"` ya da `undefined`.

## Dönüş değeri

Bir `IconDef`. Şekilsiz olabilir (yükleniyor, bilinmiyor, ref yok); `<Icon>` ve `Button` bunu doğru boyutta boş bir kutu
olarak çizer, bu da yerleşim sıçramasını önler.

## Örnek

```tsx
import { registerIconPack, icon } from "march/icons/packs";
import lucide from "march/icons/lucide/pack";
import { Button } from "march/ui";

registerIconPack(lucide);

// the icon name comes from data
const actions = [
  { id: "save", label: "Kaydet", icon: "lucide:save" },
  { id: "share", label: "Paylaş", icon: "lucide:share-2" },
];

function Toolbar() {
  return (
    <div>
      <For each={actions}>
        {(a) => <Button icon={icon(a().icon)}>{a().label}</Button>}
      </For>
    </div>
  );
}
```

## Sık yapılan hatalar

- `icon()`'u modülün başında bir kez çağırıp sonucu saklamak: boş yer tutucuyu saklarsın. İzlenen yerde çağır ya da
  `loadIcon()`'u bekle.
- Adda ya da paket kimliğinde yazım hatası: sessizce boş ikon olur; geliştirirken `loadIcon()` ile kontrol et.
- Uygulamadaki her ikon için kullanmak: her paket ikonu çalışma zamanında yüklenir. Sabit ikonlar için doğrudan içe
  aktarmayı tercih et.
