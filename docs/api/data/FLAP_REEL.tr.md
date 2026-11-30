`FLAP_REEL`, bir SplitFlap hücresinin varsayılan makarasıdır: kanatlarına basılı karakterler, dönüş sırasıyla. Bir
boşlukla başlar (tamamlama için kullanılan boş kanat), ardından büyük harflerle Türk alfabesi (A B C Ç D E F G Ğ H I İ J
K L M N O Ö P R S Ş T U Ü V Y Z), sonra Q W X, 0–9 rakamları ve `. , : - / ' ! ? & + # @` işaretleri gelir.

```ts
export const FLAP_REEL = " ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZQWX0123456789.,:-/'!?&+#@";
```

## Ne zaman kullanılır

SplitFlap'in `chars` prop'u için kendi makaranı kurarken ve varsayılandan başlamak istediğinde okursun: birkaç
karakter eklemek ya da hücreler hedefe daha hızlı varsın diye kısaltmak için. SplitFlap'i kullanmak için gerekmez;
zaten varsayılandır.

## SplitFlap onu nasıl kullanır

- Hücre bu metin üzerinde ileri döner; o anki karakterden hedefe olan uzaklık kaç kanat düşeceğini belirler; kısa bir
  makara daha çabuk yerine oturur.
- Makarada küçük harf yoktur; bu yüzden SplitFlap metni göstermeden önce sayfanın dilinde büyük harfe çevirir (Türkçe
  bir sayfada `istanbul` → `İSTANBUL`).
- İlk karakter, `length`'ten kısa metni tamamlamak için kullanılan boş kanattır.
- Makarada olmayan bir karakter (`€`, bir emoji) hücresinde kanatsız, hemen gösterilir.

## Örnek

```tsx
import { SplitFlap, FLAP_REEL } from "march/data";

// a price board: the default reel plus currency signs
const PRICES = FLAP_REEL + "₺€$";
<SplitFlap value={$price} chars={PRICES} length={8} align="end" />;

// a digits-only reel turns much faster than the full alphabet
<SplitFlap value={$gate} chars=" 0123456789" length={3} />;
```

## Sık yapılan hatalar

- Baştaki boşluğu olmayan bir makara kurmak: ilk karakter tamamlama kanadı olur, kısa metin `A` ile tamamlanır.
- Makaraya yanlışlıkla küçük harf eklemek: SplitFlap metni büyük harfe çevirmeyi bırakır; büyük ve küçük harfler ayrı
  kanatlar olur.
- "Sıralamak" için düzeni değiştirmek: düzen, dönüş sırasıdır. Sık kullanılan karakterleri birbirine yakın tut.
