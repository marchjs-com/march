`askReason()` küçük bir kipli pencere açar, kullanıcıya yapmak üzere olduğu şeyi **neden** yaptığını sorar ve yazdığı
gerekçeyle çözülür. Denetlenen işlemler içindir: birinin özel verisini görmek, bir sınırı aşmak, bir siparişi iade
etmek, müşteri adına silmek. Gerekçe en az `min` karakter olmalıdır; ayrıca sabit bir listeden bir amaç da
isteyebilirsin, böylece denetim kaydına hem süzülebilen bir kategori hem serbest metin girer.

## Ne zaman kullanılır

- Kaydında neden yapıldığının yazması gereken işlem (yönetim araçları, destek konsolları, sağlık ya da finans
  verisi): **askReason()**.
- Gerekçesiz düz bir evet / hayır: **confirm()**.
- Başka tek bir metin değeri (ad, bağlantı): **prompt()**.

## Nasıl çalışır

`askReason`, `openDialog` üstüne kuruludur (`sm` boyutu). Gövdede `message`, ardından `purposes` boş olmayan bir
listeyse "Purpose" etiketli bir `Select`, ardından altında sayaç olan çok satırlı bir "Reason" alanı vardır ("12 / 10":
kırpılmış uzunluk / en az). İlk odağı gerekçe alanı alır. Onay düğmesine (varsayılan "Continue") ya da alanda
Ctrl+Enter / Cmd+Enter'a basınca şu sırayla denetlenir: (amaç listesi varsa) bir amaç seçilmiş mi, sonra kırpılmış
gerekçe en az `min` karakter mi. Geçemeyen denetim iletisini alanın altında gösterir ve pencere açık kalır; alanı
değiştirmek iletiyi temizler. Vazgeç, Escape, örtü ve × `null` ile çözer.

## Parametreler

Hepsi isteğe bağlı, tek nesnede:

- `title` — başlık (varsayılan "Reason", çevrilir). `message` — neyin kaydedileceğini anlatan paragraf.
- `min` — kırpılmış gerekçenin en az uzunluğu. Varsayılan `10`.
- `purposes` — `[{ value, label }]`. Boş değilse bir amaç seçmek zorunludur ve sonuç bir nesneye dönüşür.
- `danger` — `true`: onay düğmesi `danger` türünü kullanır.
- `ok` / `cancel` — düğme etiketleri (varsayılan "Continue" / "Cancel").
- `labels` — kendi metinlerin: `reason` ve `purpose` (alan etiketleri), `choose` (listenin boş seçeneği),
  `choosePurpose` (amaç seçilmediğinde hata), `tooShort(min)` (kısa gerekçe hatası).
- `counter` — `false` "n / min" sayacını gizler. Varsayılan `true`.
- `dialog` — pencerenin görünümü: `size`, `class`, `target`, `closeButton`, `closeLabel`, `motion`.

## Dönüş değeri

- `purposes` olmadan: `Promise<string | null>`, kırpılmış gerekçe.
- `purposes` ile: `Promise<{ category, text } | null>`; `category` seçilen amacın `value`'sudur. TypeScript doğru türü
  verdiğin seçeneklerden çıkarır.

## Örnek

```tsx
import { askReason, Button } from "march/ui";

function OpenPatientRecord(props: { id: string; open: (id: string) => void; audit: (e: object) => Promise<void> }) {
  const onOpen = async () => {
    const answer = await askReason({
      title: "Open a patient record",
      message: "Access to records is logged with your name and reason.",
      min: 15,
      purposes: [
        { value: "treatment", label: "Treatment" },
        { value: "billing", label: "Billing" },
        { value: "support", label: "Support request" },
      ],
      ok: "Open record",
    });
    if (!answer) return; // cancelled
    // answer is { category, text } because purposes were given
    await props.audit({ record: props.id, purpose: answer.category, reason: answer.text });
    props.open(props.id);
  };
  return <Button on:click={onOpen}>Open record</Button>;
}
```

## Erişilebilirlik ve klavye

İki alan da `Field` aracılığıyla adlandırılır, her hata kendi alanına bağlanır. Gerekçe alanında Enter yeni satır
ekler; Ctrl+Enter / Cmd+Enter gönderir; Escape vazgeçer; odak açan öğeye döner.

## Sık yapılan hatalar

- `purposes` verilmişken sonucu metin sanmak: sonuç `{ category, text }`'tir.
- Gerekçeyi isteğe bağlı yapmak için `min`'i `0` yapmak: o zaman tek bir Continue boş bir gerekçe kaydeder. Gerekçe
  gerekmiyorsa `confirm()` kullan.
- Denetim kaydını sonucu beklemeden yazmak: yalnızca `null` olmayan bir yanıttan sonra kaydet.
