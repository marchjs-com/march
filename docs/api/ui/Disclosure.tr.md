`Disclosure` katlanıp açılan bir bölümdür: her zaman görünen bir özet satırı ("Gelişmiş ayarlar", "Teslimat bilgileri")
ve özete basınca açılıp kapanan bir gövde. Tarayıcının kendi `<details>` ve `<summary>` elementleri üzerine kuruludur;
bu yüzden klavye, ekran okuyucular ve sayfada bulma (metin içeride bulununca kapalı bölümü açar) hiçbir betik olmadan
çalışır. Başlığın önündeki ok (chevron) açık duruma göre döner.

## Ne zaman kullanılır

- Bir formu ya da sayfayı kısa tutmak için isteğe bağlı ya da gelişmiş içeriği gizlemek: kendi başına açılan tek bir
  bölüm.
- Birini açınca diğerlerinin kapanması gereken ya da tek bir çerçeveyi paylaşan birkaç bölüm: **Accordion**.
- Görünümler arası bir seçim olan içerik (aynı anda biri görünür, yan yana başlıklar): **Tabs**.
- Bir düğmenin yanında yüzen bir panel: **Popover**.

## Nasıl çalışır

Bileşen bir kez çalışır ve `<details class="m-disclosure">` döndürür. `open` özniteliği bir bağlamadır: March JSX'te
`open={$open}` sinyalini canlı okur, `$open`'ı değiştirmek bölümü açar ya da kapatır. Özete basmayı tarayıcı ele alır;
`open` özniteliğini çevirir ve yerel `toggle` olayını atar; Disclosure da ardından `onToggle(isOpen)`'u çağırır. Senin
sinyaline senin yerine yazılmaz: kullanıcıyı izlemesini istiyorsan `onToggle`'da yaz. `title` ve alt öğeler özetin ve
gövdenin içinde reaktif ifadeler olarak çizilir. Temizlenecek bir şey yoktur.

## Prop'lar

- `title` — özet satırı, zorunlu. Metin ya da herhangi bir düğüm (bir ikon ve etiket, sayılı bir rozet).
- `open` — açık başlaması için `true`; `open={$open}` onu sinyalinle (tek yönlü) eşit tutar. Düz koddan bir sinyal ya
  da `reactive()` erişimcisi ver: etiketlenmemiş sıradan bir işlev `true` sayılır. Varsayılan `false`.
- `onToggle` — `(open: boolean) => void`; her açılış ya da kapanıştan sonra çağrılır, ister kullanıcı ister senin
  değerin yol açsın.
- `marker` — başlığın önündeki işaret. `true` (varsayılan): dönen Chevron. `false`: işaret yok. Bir düğüm: kendi
  işaretin, olduğu gibi çizilir (dönmez).
- `class` — köke (`.m-disclosure`) eklenen sınıf; parçalar `.m-disclosure-summary`, `.m-disclosure-marker`,
  `.m-disclosure-body`.
- `children` — gövdenin içeriği.

## Olaylar

`onToggle(open)` yeni durumu bildirir. Element yerel `toggle` olayını da atar; bu yüzden bir sarmalayıcıdaki
`on:toggle` da çalışır.

## Örnek

```tsx
import { Disclosure, Badge, TextInput, Field } from "march/ui";

function ShippingForm() {
  let $advanced = false;
  let $note = "";
  return <form>
    {/* the signal follows the user through onToggle, and code can open it by writing $advanced */}
    <Disclosure open={$advanced} onToggle={(open) => { $advanced = open; }}
      title={<>Delivery note <Badge>{$note ? "1" : "0"}</Badge></>}>
      <Field label="Note for the courier">
        <TextInput bind:value={$note} placeholder="Ring twice" />
      </Field>
    </Disclosure>
  </form>;
}
```

## Erişilebilirlik ve klavye

Özet odaklanabilir ve tarayıcı tarafından açık ya da kapalı durumuyla bir düğme olarak okunur. Enter ve Space açıp
kapatır. Chevron ve kendi işaretin yardımcı teknolojiden gizlenir; okunan yalnızca başlıktır. Kapalı içerik Tab
sırasında değildir.

## Sık yapılan hatalar

- `open={$advanced}` verip kullanıcı tıklayınca sinyalin değişmesini beklemek: tek yönlüdür. Örnekteki gibi sinyali
  `onToggle`'da yaz; yoksa değerinin bir sonraki değişimi ekrandakiyle çelişebilir.
- `title`'ın içine bir Button koymak: `<summary>` içindeki etkileşimli içerik klavyeyi ve ekran okuyucuları şaşırtır.
  Eylemleri gövdeye koy.
- Birbirini dışlayan bir bölüm grubu için Disclosure kullanmak: hangisinin açık olduğunu yöneten Accordion'u kullan.
