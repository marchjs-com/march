`announce(text)`, ekran okuyucu kullananlara, klavye odağını hareket ettirmeden bir şey söyler. Bir liste süzülünce
("3 sonuç"), form kaydedilince ("Kaydedildi") ya da bağlantı kopunca gören kullanıcı değişikliği fark eder; ekran okuyucu
kullanan ise sayfa konuşmazsa hiçbir şey duymaz. `announce` bunu, March'ın tüm uygulama için oluşturduğu bir çift gizli
canlı bölge (live region) ile yapar.

## Ne zaman kullanılır

- Kullanıcının nerede göründüğünü fark edemeyeceği sonuçlar: sonuç sayıları, "Kaydedildi", "Ürün sepete eklendi",
  "Yükleme başarısız".
- Zaten odakta olan ya da bir diyaloğun parçası olan metin için değil: ekran okuyucular onları kendiliğinden okur.
- Toast'un yerine değil: görsel bildirimler ayrı bir bileşendir. İkisi de gerekiyorsa birlikte kullanın.

## Parametreler

`announce(text: string, opts?: { politeness?, clearAfter? })`, bir şey döndürmez.

- `text`: kırpılır; boş metin hiçbir şey yapmaz.
- `politeness`: `"polite"` (varsayılan) okuyucunun cümlesini bitirmesini bekler. `"assertive"` onu keser (bölge
  `role="alert"` taşır); rutin güncellemeler için değil, hemen dikkat isteyen hatalar için kullanın.
- `clearAfter` (ms): bölgeyi bu süre sonra boşaltır. Varsayılan yapılandırmadaki `clearAfter` (7000). `0`, metni bir
  sonraki duyuruya kadar tutar.

## Nasıl çalışır

İlk çağrı, katman yığınında görsel olarak gizli iki `div` oluşturur (`aria-live="polite"` ve `role="status"`; ile
`aria-live="assertive"` ve `role="alert"`). Canlı bölge yalnızca içeriği değişince okunduğundan, metin bölge
boşaltıldıktan yaklaşık 50 ms sonra yazılır; aynı metni iki kez söyleyebilmenin nedeni de budur. Aynı metin aynı
politeness ile `dedupeMs` (250 ms) içinde tekrar gelirse yok sayılır; bir yığın aynı güncelleme bir kez okunur. Her ileti
`announcer.history()`'ye eklenir ve `announcer:announce` olarak yayılır.

## Örnek

```tsx
import { announce } from "march/managers";

export function SaveButton(props: { save: () => Promise<void> }) {
  const onSave = async () => {
    try {
      await props.save();
      announce("Kaydedildi");                              // polite
    } catch {
      announce("Kaydedilemedi. Tekrar deneyin.", { politeness: "assertive" });
    }
  };
  return <button on:click={onSave}>Kaydet</button>;
}
```

## Sık yapılan hatalar

- Her tuş vuruşunda veya satır güncellemesinde duyurmak: okuyucu geride kalır. Özeti duyurun ("12 sonuç").
- Rutin iletiler için `"assertive"` kullanmak; kullanıcının dinlediğini keser.
- Metnin DOM'da kalmasını beklemek: `clearAfter` sonra silinir, bölgeleri depo olarak kullanmayın.
