`Faq`, sık sorulan sorular bloğudur: her soru, açılınca cevabını gösteren bir satırdır. Ziyaretçinin karar vermeden önceki
çekincelerini yanıtlar ("Ücretsiz mi?", "İptal edebilir miyim?") ve yazdıkça listeyi daraltan bir arama kutusu
ekleyebilir. `Accordion` üzerine kuruludur; açma, kapama ve klavye zaten çözülmüştür.

## Ne zaman kullanılır

- Bir açılış ya da destek sayfasında satış öncesi ya da yardım soruları: **Faq**.
- Soru-cevap olmayan açılır liste: `Accordion`.
- Kendi sayfaları olan uzun yardım makaleleri: bir SSS değil, doküman düzeni ve arama.

## Nasıl çalışır

`items` verirsiniz: `{ q, a, keywords? }`. `q` soru metnidir, `a` cevaptır (metin ya da herhangi bir düğüm), `keywords`
yalnız aramanın kullandığı ek sözcüklerdir (eş anlamlılar, ürün adları).

- **Düzen.** `center` (varsayılan) tek sütun soru demektir. `split` başlangıçta bir başlık sütunu (`title`, `lead` ve bir
  `contact` satırı, örneğin "Takıldınız mı? Bize yazın") ve sonda soruları koyar; telefonda alt alta dizilir. `title`,
  `lead` ve `contact` yalnız `split`'te görünür.
- **Açılma.** Satırlar "separated" akordeon görünümünü kullanır. Varsayılan olarak aynı anda tek soru açıktır; `multiple`
  birkaçının açık kalmasına izin verir.
- **Arama.** `search`, soruların üstünde bir arama kutusu gösterir. Yazmak listeyi ortak bulanık sıralamayla daraltır:
  büyük-küçük harfi ve aksanları yok sayar, yazım hatalarını tolere eder ve soruya, `keywords`'e ve (cevap metinse) cevaba
  bakar. Kutunun altında nazik bir satır "3 of 12 questions" der (`count={false}` kaldırır). Hiçbir şey eşleşmezse
  listenin yerine bir boş durum satırı gösterilir.
- **Metinler.** `labels` arama yer tutucusunu / adını (`search`), sayı satırını (`count(shown, total)`) ve boş mesajını
  (`empty`) değiştirir; varsayılanlar çevrilmiştir.
- **Giriş.** `split`'te başlık sütunu bir `Reveal` ile girer (`reveal`, varsayılan `"up"`; `"none"` kapatır).
- `items` bileşen oluşturulurken okunur. Değişen bir liste için bileşeni yeniden oluşturun.

## Prop'lar

- `items` (zorunlu) — sorular.
- `layout` — `"center"` (varsayılan) ya da `"split"`. `title`, `lead`, `contact` — `split`'in başlık sütunu.
- `search` — arama kutusunu göster. `count` — sonuç sayısı (varsayılan true). `multiple` — aynı anda birkaçı açık
  (varsayılan false).
- `labels`, `reveal`, `class` — yukarıdaki gibi (`class` kök `.m-faq` üzerine gider).

## Örnek

```tsx
import { Faq } from "march/landing";

function Questions() {
  return <Faq
    layout="split"
    title="Questions, answered"
    lead="Can't find what you need? We reply within a day."
    contact={<a href="mailto:hello@example.com">hello@example.com</a>}
    search
    items={[
      { q: "Is March free?", a: "Yes. It is open source under the MIT licence." },
      { q: "Does it work without a server?", a: "Yes, it builds to static files.", keywords: "static hosting cdn" },
      { q: "Can I use it with TypeScript?", a: <p>Yes. Types ship with the package.</p> },
    ]}
  />;
}
```

## Erişilebilirlik ve klavye

Her soru akordeonun içinde bir düğmedir: Tab aralarında gezdirir, Enter ya da Space açar ve kapatır, açık durum ekran
okuyuculara bildirilir. Arama kutusunun erişilebilir bir adı (`labels.search`) vardır ve sonuç sayısı nazik bir canlı
bölgedir; yazdıktan sonra eşleşme sayısı duyurulur.

## Sık yapılan hatalar

- Varsayılan düzende `title` ya da `lead` vermek: yalnız `split`'te çizilirler.
- `q` içine işaretleme koymak: o bir metindir (aramada ve satır kimliği olarak da kullanılır). İşaretlemeyi `a`'ya koyun.
- Bir soruyu tekrarlamak: çalışır (tekrarlanan `q`, akordeon kimliğine yerini ekler; her satır kendi başına açılır), ama
  okuyucu iki aynı başlık görür; birini yeniden yaz.
- Aramanın düğüm olan cevapların içindeki sözcükleri bulmasına güvenmek: yalnız metin cevaplar aranır; `keywords` ekleyin.
