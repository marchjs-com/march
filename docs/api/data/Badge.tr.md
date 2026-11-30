`Badge` küçük, satır içi bir etikettir. Üç işi vardır: renk tonunda bir **durum** ("Etkin", "Taslak", "Başarısız"),
metnin önünde renkli bir nokta taşıyan **noktalı rozet** ("Canlı" ya da "Çevrimiçi" için sabit ya da atan) ve okunmamış
ileti gibi bir sayıyı gösteren, sıfırda kendini gizleyen ve büyük sayıları "99+" ile sınırlayan **sayaç rozeti**.
`onClick` verirsen aynı görünüm gerçek bir düğmeye dönüşür; aç/kapa bir süzgeç ya da tıklanabilir sürüm etiketi için.

## Ne zaman kullanılır

- Başlığın yanında, tablo hücresinde ya da liste satırında kısa bir durum veya kategori: **Badge**.
- Bir ikonun, sekmenin ya da menü öğesinin üzerindeki yeni / okunmamış sayısı: `count` ile **Badge** (köşede
  `size="xs"` ile).
- Metinsiz yalnızca renkli bir nokta (avatar üzerindeki çevrimiçi göstergesi): **StatusDot**.
- Kaldırılabilen bir etiket ya da formun parçası olarak açılıp kapanan bir süzgeç: **Chip**.
- Bir şeyi açıklayan ileti: rozet değil **Alert** ya da **Notice**.

## Nasıl çalışır

`Badge` bir kez çalışır. Ne döndüreceği, oluşturulurken gördüğü prop'lara bağlıdır:

- **Sayaç rozeti** (`count` verilmiş, sinyal olarak bile): sayıyı `countLabel` (ya da senin `format`'ın) ile yazan bir
  `<span class="m-badge m-badge-count">` çizen reaktif bir parça döndürür; sayı 0 iken hiçbir şey çizmez (`showZero`
  yoksa). Ton varsayılan olarak `danger`'dır. Alt öğeler kullanılmaz.
- **Metin rozeti** (`count` yok): alt öğeleri taşıyan bir `<span class="m-badge">`; `tone` vermezsen `neutral`.
  `dot={true}` hazır noktayı (bir StatusDot) ekler; `dot={düğüm}` oraya kendi işaretini (bir ikon) koyar. `pulse`,
  `dot` olmasa da hazır noktayı atarken çizer (`true` ya da `"ring"`: nefes alan halka, `"blink"`: yanıp sönme).
- **Tıklanabilir** (`onClick` verilmiş): öğe `<span>` yerine odak halkası ve üzerine gelme görünümü olan bir
  `<button type="button">` olur; `pressed` onu aç/kapa düğmesi yapar, `disabled` devre dışı bırakır.

`tone`, `pressed`, `disabled`, `ariaLabel` ve `label` sinyal olabilir; `onClick` ve `count` olup olmadığı bir kez
belirlenir.

## Prop'lar

- `tone` — `"neutral"` (varsayılan; sayaçta `"danger"`), `"primary"`, `"info"`, `"success"`, `"warn"` ya da
  `"danger"`. Başka bir tema rengi için ortak prop `m:color`'ı kullan.
- `variant` — `"soft"` (varsayılan, renkli hafif zemin) ya da `"solid"` (tonun tam rengi ve karşıt metin; öne çıkması
  gereken sayaç).
- `size` — `"md"` (varsayılan) ya da ikon düğmesi, sekme veya ray öğesi köşesindeki mini rozet `"xs"`.
- `children` — metin rozetinin metni ya da içeriği.
- `dot` — hazır nokta için `true` ya da işaret olarak kullanılacak bir düğüm.
- `dotColor` — hazır noktanın tema renk belirteci. Varsayılan: tonun metin rengi.
- `pulse` — `true` / `"ring"` ya da `"blink"`: hazır nokta atar. Azaltılmış harekette durur.
- `count` — sayaç rozetinin sayısı (canlı). `null` / sayı olmayan değerler 0 sayılır.
- `max` — `max+` yazmadan önce gösterilen en büyük sayı. Varsayılan 99.
- `showZero` — sayaç rozeti 0'da da görünür kalır.
- `label` — ekran okuyucular için sayıdan sonraki sözcükler: `label="okunmamış"` erişilebilir adı "7 okunmamış" yapar.
- `format` — sayıyı kendin yazmak için `(n, max) => içerik` ("1k+"). Varsayılan: `countLabel`.
- `onClick` — rozeti düğme yapar; `MouseEvent` alır.
- `pressed` — tıklanabilir rozet: `true` / `false` `aria-pressed`'i ve basılı görünümü ayarlar; boş bırakılırsa düz
  düğmedir.
- `disabled` — tıklanabilir rozet: basılamaz.
- `ariaLabel` — görünen metin tek başına yetmediğinde erişilebilir ad ("str" → "Tür: string. Değiştir").
- `class` — eklenen sınıflar.

## Olaylar

`onClick(event)` — yalnızca tıklanabilir rozette. Her düğme gibi Enter ve Boşluk da basar.

## Örnek

```tsx
import { Badge } from "march/data";
import { If } from "march";

function InboxHeader(props: { unread: () => number; live: () => boolean }) {
  let $onlyUnread = false;
  return <header class="inbox-head">
    <h2>Inbox</h2>
    {/* hidden at 0, "99+" above 99, read as "12 unread" */}
    <Badge count={props.unread} label="unread" variant="solid" />
    {/* a status with a pulsing dot, only while live */}
    <If when={props.live}><Badge tone="success" pulse>Live</Badge></If>
    {/* a toggle: the same look as a button with aria-pressed */}
    <Badge tone="info" pressed={$onlyUnread} onClick={() => { $onlyUnread = !$onlyUnread; }}>Unread only</Badge>
  </header>;
}
```

## Erişilebilirlik ve klavye

Metin rozeti düz metindir ve çevresindeki cümlenin parçası olarak okunur. `label`'lı sayaç rozeti çıplak bir sayı
yerine "7 okunmamış" diye okunur; sayının görünür bir bağlamı yoksa mutlaka ver. Nokta süs amaçlıdır. `onClick` ile
rozet yerel bir düğmedir: Tab ile ulaşılır, Enter ve Boşluk ile basılır, odak halkası görünür ve `pressed`
`aria-pressed`'i yazar.

## Sık yapılan hatalar

- Sayıyı alt öğe olarak yazmak (`<Badge>{n}</Badge>`): 0'da gizlenmez, 99+ ile sınırlanmaz. `count` kullan.
- Bir rozeti sayaç ile metin arasında değiştirmek ya da `onClick`'i sonradan eklemek: bunlar bir kez seçilir. Bunun
  yerine farklı bir Badge çiz (örneğin `<If>` içinde).
- Yalnızca renge güvenmek ("kırmızı başarısız demek"): durumu metin söylemeli.
- Sık bir tabloda pek çok rozeti tıklanabilir yapmak: tıklanabilir rozet etiket gibi görünür; eylem önemliyse Button
  ya da Chip tercih et.
