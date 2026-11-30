`onBrandFill(bg)` tek bir soruya cevap verir: `bg` renginde bir dolgunun üzerine konacak yazı ya da ikon ne renk olmalı? `"#FFFFFF"` ya da `"#14181F"` (siyaha yakın) döndürür.

## Ne zaman kullanılır

- Marka renkli arka planlı kendi çip, avatar ya da bannerını çiziyorsun ve okunur bir etiket rengi gerekiyor.
- Bir temanın içinde aynı kural `--m-on-primary-fill`, `--m-on-danger-fill`, `--m-on-cat-1` ve `--m-on-<marka>` değişkenlerini üretir; yerleşik bileşen ve temalar için onu kendin çağırmazsın.
- Genel oran denetimi için `contrast`; *sayfa üzerindeki* yazı için `ensureContrast`.

## Nasıl çalışır

HADİ'nin marka kuralı: beyazın `bg` üzerindeki karşıtlığı en az 2,6:1 ise beyaz seçilir. Turuncu ya da gök mavisi gibi doygun marka renklerinde beyaz, gövde yazısı düzeyi olan 4,5:1'in altında kalsa da iyi okunur ve marka görünümünü korur; 2,6'nın altında beyaz ile siyaha yakın renk karşılaştırılır, karşıtlığı yüksek olan döner. Yani katı bir "en iyi karşıtlık" kuralından daha çok beyazı tercih eder. Girdi onaltılık renk olmalıdır.

## Örnek

```ts
import { onBrandFill } from "march/theme";

onBrandFill("#F2801F"); // "#FFFFFF" (white on orange, 2.6:1 or better)
onBrandFill("#FFD400"); // "#14181F" (near-black on yellow)

// A tag with a colour chosen by the user.
export const Tag = (props: { color: string; children?: unknown }) =>
  <span style={() => ({ background: props.color, color: onBrandFill(props.color) })}>{props.children}</span>;
```

## Sık yapılan hatalar

- AA gövde yazısı karşıtlığı beklemek: 2,6 eşiği marka dolgusu üzerindeki büyük ya da kalın etiketler içindir. Dolgu üzerinde küçük yazı için `contrast` ile denetle.
- Saydam ya da CSS değişkeni olan renk vermek: yalnızca onaltılık anlaşılır.
