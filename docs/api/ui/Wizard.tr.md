`Wizard`, uzun bir formu adımlara böler: üç ekranlı kayıt, ödeme, ilk kullanım turu. Bir seferde tek adım gösterir; üstte
aşama listesi ve ilerleme çubuğu, altta Back / Next düğmeleri vardır. Next'e basmak yalnızca geçerli adımın alanlarını
doğrular; son adımın düğmesi bütün formu gönderir. İnsanlar geri dönünce yazdıkları kalır. Birbirine yapıştırılmış birkaç
form değil, tek değer kümesi olan tek bir formdur.

## Ne zaman kullanılır

- Tek ekran için fazla uzun ya da çeşitli, sonraki soruların öncekilere bağlı olduğu form: **Wizard**.
- Kısa form ya da insanların her şeyi bir arada görüp düzenlemek istediği form: şemalı **Form**.
- Yalnızca gezinme olan adımlar (tur, bağımsız sayfalardan oluşan kontrol listesi): kendi içeriğinle **Steps**.
- Her adımın sunucuya ayrı kaydolduğu akış: tek Wizard değil, ayrı yollar (route).

## Nasıl çalışır

Bir adım `{ title, description?, fields? | schema?, validate?, render? }` biçimindedir. Wizard bütün adımlar için **tek** bir
form (bir `useForm` denetleyicisi) kurar:

- **Şema.** `schema` verirsen her alanı o tanımlar. Vermezsen wizard her adımın `schema`'sını tek şemada birleştirir; böylece
  her adım kendi alanlarını getirebilir. `initial` başlangıç değerlerini verir (nesne ya da işlev).
- **Bir adım ne gösterir.** Varsayılan olarak adımın alanlarını: `fields` (ad listesi) ya da yoksa `schema`'sındaki adlar,
  formun alan çizicisiyle çizilir (`layout` `"stack"` ya da `"grid"`, grid için `cols`). `render(form)` bunun yerine formla
  bağlı herhangi bir bileşeni kullanabilen kendi gövdeni koyar.
- **Next'te doğrulama.** Adımın alanları şemaya göre denetlenir, sonra senin `validate(values)`'in çalışır. O, alan adına
  göre mesaj nesnesi, adım düzeyinde bir mesaj için tek bir metin (düğmelerin üstünde bir uyarıda gösterilir) ya da
  `null` döndürür. Bir şey başarısızsa wizard adımda kalır ve hataları gösterir; değilse ilerler. Alan hataları yazarken de
  `validateOn`'a göre görünür (varsayılan `"blur"`, `"change"` ya da `"submit"`).
- **Gezinme.** Son adımda Next, `form.submit()`'i çağırır; o şemanın son doğrulamasını yapar, sonra
  `onSubmit(values, form)`'u çalıştırır; `onSubmit` sürerken düğme meşgul görünür, fırlatılan hata form düzeyinde bir uyarı
  olarak çıkar. Back her zaman serbesttir. Aşama listesi geriye serbestçe, ileriye ise yalnızca hedeften önceki her adım
  geçerliyse atlatır. Bir alanda Enter, Next gibi davranır. Her değişimden sonra adımın başlığı odağı alır ve
  `onStep(index)` 0 tabanlı yeni sırayla çağrılır.
- **Dışarıdan denetim.** `onReady(form, api)` bir kez, form ve `{ index(), next(), back(), go(i) }` ile çağrılır. Başka yerde
  kurulmuş bir denetleyiciyi paylaşmak için kendi `form`'unu ver.
- **Canlı adımlar.** `steps` canlı okunur: yeni bir liste wizard'ı ilk adımdan yeniden kurar ama o ana dek yazılan değerleri korur.

## Prop'lar

- `steps` — zorunlu, yukarıdaki liste. `schema`, `initial`, `form`.
- `onSubmit`, `onStep`, `onReady` — geri çağrılar.
- `submitLabel` — son adımın düğmesi (varsayılan "Finish").
- `layout`, `cols`, `validateOn`.
- `stepper`, `progress`, `count`, `backButton` — gösterilecek parçalar (hepsi varsayılan true): aşama listesi, çubuk,
  "Step 2 of 3" metni ve Back düğmesi.
- `labels` — `back`, `next` (metin ya da düğüm), `step(index)` (başlıksız adımın başlığı, varsayılan "Step N") ve
  `count(index, total)`; sıralar 0 tabanlıdır.
- `class` — `<form>`'a (`m-wizard`); `m:color` renklendirir.

## Örnek

```tsx
import { Wizard } from "march/ui";
import { schema } from "march/schema";

const account = schema({
  email: { type: "email", required: true },
  password: { type: "password", required: true, min: 8 },
});
const profile = schema({
  name: { type: "text", required: true },
  plan: { type: "pick", options: ["free", "pro"], default: "free" },
});

function Signup(props: { create: (v: Record<string, unknown>) => Promise<void> }) {
  return <Wizard
    submitLabel="Create account"
    onSubmit={(values) => props.create(values)}
    steps={[
      { title: "Account", description: "How you sign in.", schema: account },
      { title: "Profile", schema: profile,
        // a step-level rule: a message instead of a field error
        validate: (v) => (v.name === "admin" ? "Pick another name" : null) },
    ]}
  />;
}
```

## Erişilebilirlik ve klavye

Wizard, gönderirken `aria-busy` olan bir `<form novalidate>`'dir. Her adım, başlığıyla etiketlenen bir bölümdür ve adım
değişince başlık (tabindex -1 olan bir başlık öğesi) odağı alır; ekran okuyucular nerede olduğunu duyurur. İlerleme
çubuğunun etiketi "Step 2 of 3" metnidir. Hatalar alanlarına bağlıdır; adım düzeyi ve gönderme hataları tehlike
uyarılarında görünür. Bütün denetimler yerel düğme ve alanlardır.

## Sık yapılan hatalar

- `fields`'a hiçbir şemanın tanımlamadığı bir alan koymak: onu doğrulayacak bir şey yoktur.
- `validate`'te `values` argümanı yerine kendi sinyallerinden değer okumak.
- İnsanlar formu doldururken yeni bir `steps` listesi üretmek (sinyalleri değişince yeni nesneler döndüren bir getter):
  wizard değerleri koruyarak ilk adıma döner.
