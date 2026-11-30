`back()` geçmişte bir kayıt geri gider; tarayıcının Geri düğmesiyle birebir aynı. Sayfanın içindeki "Geri" ya da
"Vazgeç" düğmeleri içindir: kullanıcı sabit bir adrese değil, geldiği yere döner.

## Ne zaman kullanılır

- Ayrıntı sayfasında ya da formda Geri / Vazgeç / Kapat düğmesi: **back()**.
- Sabit bir hedef ("hep listeye git"): `navigate("/list")`. Sayfa doğrudan açıldıysa ve geçmişte öncesi yoksa `back()`
  uygulamadan çıkar.
- Modal rotayı kapatmak: `closeModal()`; modal doğrudan açıldıysa o durumu da yönetir.

## Nasıl çalışır

`back()` yönlendiricinin adresinin `history.back()`'ini çağırır: sayfanın kendi geçmişi ya da yönlendirici
`memoryHistory()` ile kurulduysa onun listesi. Yönlendirici değişikliği tarayıcı düğmesindeki gibi işler: önceki
sayfayı gösterir, kaydırma konumunu geri getirir ve önce `beforeLeave` denetimlerini çalıştırır. Bir denetim hayır
derse adres geri konur ve kullanıcı yerinde kalır. Bir şey döndürmez; sayfa eşzamanlı değil, kısa süre sonra değişir.

## Örnek

```tsx
import { back } from "march/router";
import { Button } from "march/ui";

function EditUser(props: { save: () => Promise<void> }) {
  return <form on:submit={(e: Event) => { e.preventDefault(); void props.save(); }}>
    {/* ... fields ... */}
    <Button type="submit" variant="primary">Save</Button>
    {/* back to wherever the person came from */}
    <Button on:click={back}>Cancel</Button>
  </form>;
}
```

## Sık yapılan hatalar

- "Üst sayfaya git" gibi kullanmak: rota ağacını değil geçmişi izler. Bunun için `navigate()` kullan.
- Çağrıdan hemen sonra rotayı okumak: değişiklik tarayıcı (ya da bellek geçmişi) bildirdikten sonra olur.
- Yönlendirici yokken beklentiyle çağırmak: `createRouter()` yoksa `back()` tarayıcının geçmişini kullanır.
