`_enter(owner, value)` async bileşenler için bir derleyici çıktı hedefidir. Bir bileşen `async function Name() { … await x … }`
olarak yazıldığında derleyici her `await x`'i `_enter(owner, await _leave(x))` biçimine çevirir (`owner`, bileşenin sahibidir
ve en üstte `getOwner()` ile yakalanır). `_enter`, await'ten sonra bu sahibi geçerli sahip olarak geri koyar. Onu siz
yazmazsınız.

## Neden gerekli

March "kim neye sahip" bilgisini global bir değişkende tutar: geçerli sahip (owner). Bileşenler, etkiler ve `onCleanup()` bu
değişkene kayıt olur; böylece bileşen kalkınca her şey temizlenir. Senkron bir fonksiyon bu değişkeni bütün çalışması
boyunca korur. `await` bunu bozar: fonksiyon durur, sayfanın geri kalanı çalışmaya devam eder ve fonksiyon sonraki bir
mikro görevde devam ettiğinde global sahip başka bir şeydir (çoğu zaman hiçbir şey). Düzeltme olmasaydı await'ten sonraki
kod sahipsiz alt bileşen oluşturur ya da sahipsiz `onCleanup()` çağırırdı ve bunlar asla temizlenmezdi.

## Nasıl çalışır

`_enter(owner, value)` geçerli sahibi `owner` yapar, geçerli dinleyiciyi temizler (devam eden kod sinyalleri izlemez) ve
yeniden yazılan ifadenin sonucunu koruması için `value`'yu döndürür. Ayrıca, sahip hâlâ aynıysa onu `null`'a sıfırlayan bir
mikro görev planlar; böylece devam eden kod sahibini sonradan çalışan ilgisiz koda sızdıramaz.

## Parametreler

- `owner` — bileşenin sahibi (`Owner | null`), ilk await'ten önce yakalanır.
- `value` — beklenen sonuç, olduğu gibi geçirilir.

## Dönüş değeri

Değiştirilmemiş `value`.

## Örnek

```tsx
// You write an async component; the compiler adds the owner handling around each await.
export async function User(props: { id: string }) {
  const res = await fetch(`/api/users/${props.id}`);
  const user = await res.json();
  // Here the owner is back: onCleanup and child components belong to this component again.
  onCleanup(() => console.log("User removed"));
  return <h2>{user.name}</h2>;
}
```

Derleyicinin işlemediği bir dosyada aynısını elle `getOwner()` ve `runWithOwner(owner, fn)` ile yaparsınız.

## Sık yapılan hatalar

- Async bileşeni derleyicinin işlemediği (düz `.js`) bir dosyada kullanmak: sahip geri yüklenmez. `getOwner()` ile yakalayıp
  `runWithOwner` kullanın.
- Await'ten sonra sinyal okuyup izlenmesini beklemek: `_enter`'dan sonra devam eden kod izlenmez. Sinyalleri ilk await'ten
  önce okuyun ya da o kısmı alt bileşene ya da `computed`'a taşıyın.
