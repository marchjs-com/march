`If`, içeriğini **yalnız bir koşul doğruyken** gösterir. Koşul tersine dönünce içerik sayfadan kaldırılır ve temizlenir
(etkileri, dinleyicileri ve zamanlayıcıları durur); tekrar doğru olunca içerik baştan oluşturulur. March'ta JSX içinde
"eğer" yazmanın yoludur.

## Ne zaman kullanılır

- Duruma göre bir bloğu göstermek ya da gizlemek: diyalog gövdesi, hata iletisi, "giriş yapılmış" menüsü.
- Koşulu doğru yapan değeri iki kez denetlemeden kullanmak (`{(user) => …}`).
- **İki** çıktıdan birini seçmek: `<If when={…}>…<Else>…</Else></If>`.
- Üst üste birkaç seçenek (yükleniyor / hata / veri / boş): iç içe If yerine `Switch` ile `Match` daha okunaklıdır.
- Bir şeyi gizleyip durumunu ve DOM'unu canlı tutmak (kullanıcının doldurduğu form, video): `If` onu yok eder. Bunun yerine
  CSS (`class:hidden={…}`) ya da bileşenin kendi `hidden`/`open` prop'unu kullan.
- Şeylerin listesi: `For`.

## Nasıl çalışır

`If` bir kez çalışır ve bir **canlı bölge** döndürür: March'ın bir etki içinde çağırdığı fonksiyon. İçinde bir `computed`,
`when`'i okur ve bir boole'a ("doğru mu değil mi") indirger. Bölge yalnız bu boole tersine dönünce yeniden çizilir;
`when`'in değeri her değiştiğinde değil. Yani `when={$user}` kullanıcı girince ya da çıkınca yeniden çizilir, kullanıcının
bir özelliği her değiştiğinde değil.

- **Doğru (truthy)** → children oluşturulur (kendi sahibi altında ve `untrack` ile; kurulurken bir sinyal okumak tüm dalı
  yeniden çizdirmez). `children` bir `(value) => content` fonksiyonuysa doğru değeri alır; böylece `$user!.name`
  ya da null denetimi tekrarlanmaz.
- **Yanlış (falsy)** (`false`, `0`, `""`, `null`, `undefined`, `NaN`) → `else`, verilmediyse `fallback` oluşturulur. İkisi
  de yoksa hiçbir şey çizilmez.
- Her dönüşte eski dal yok edilir: DOM kaldırılır (çıkış geçişleri önce biter), etkiler ve `onCleanup` çalışır.

`<If>`'in çocuğu olarak yazılan `<Else>…</Else>`'i derleyici `else` prop'una çevirir. `h()` ile elle yazarken `else`
prop'unu kullan.

## Prop'lar

- `when` — koşul: değer, sinyal ya da fonksiyon. Zorunlu.
- `children` — içerik ya da doğru değeri alan `(value) => content`. Tembel değerlendirilir: yalnız gösterilirken.
- `else` — `when` yanlışken gösterilen içerik.
- `fallback` — `else` ile aynı; yalnız `else` verilmediğinde kullanılır.

## Örnek

```tsx
import { If, Else } from "march";

function Account(props: { user: { name: string; admin: boolean } | null }) {
  let $menuOpen = false;
  return <nav>
    {/* the function child receives the user, never null */}
    <If when={props.user}>
      {(user) => <span>Hello, {user.name}</span>}
      <Else><a href="/login">Sign in</a></Else>
    </If>

    <button on:click={() => { $menuOpen = !$menuOpen; }}>Menu</button>
    {/* only exists while the menu is open; its listeners stop when it closes */}
    <If when={$menuOpen}><ul><li>Profile</li><li>Log out</li></ul></If>
  </nav>;
}
```

## Sık yapılan hatalar

- Durumunu koruması gereken bir şeyi gizlemek için `If` kullanmak: yok edilir ve boş olarak yeniden oluşturulur.
- `{$open && <Panel />}` yazıp aynısını beklemek: basit durumlarda çalışır, ama `If` ayrıca `else`, değer biçimi ve dalın
  daha temiz yok edilmesini sağlar.
- `when`'e kazara `0` ya da `""` vermek (`when={$items.length}`): sıfır yanlıştır ve else dalı gösterilir. "Boş" için
  çoğu zaman istediğin budur, ama `when={$items.length > 0}` niyeti açıkça söyler.
- Düz JS'te (derleyicisiz) `when={x()}` sinyali satır çalıştığında bir kez okur. Canlı okunması için sinyalin kendisini
  (`when={x}`) ya da bir fonksiyon (`when={() => x()}`) ver.
