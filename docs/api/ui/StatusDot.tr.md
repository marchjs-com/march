`StatusDot`, bir durumu tek bakışta gösteren küçük, renkli bir noktadır: çevrim içi ya da canlı için yeşil, kaydedilmedi
ya da uzakta için kehribar, başarısız ya da çevrim dışı için kırmızı, boşta için gri. Şu anda olan bir şeye göz çekmek
için soluyabilir (çevresinde atan bir halka) ya da yanıp sönebilir. `label` verilirse ekran okuyucuların adını
söylediği bir resimdir ("Online"); verilmezse durumu zaten söyleyen metnin yanında yalnızca süstür. Aynı nokta içi boş
çizildiğinde bir zaman çizelgesi girdisinin ya da kanban işaretinin noktası olur.

## Ne zaman kullanılır

- Bir adın, satırın ya da sekmenin yanında bir durum (çevrim içi, canlı, derleniyor, değişti): **StatusDot**.
- Ekranda kelimeyle söylenmesi gereken durum ("Taslak", "Ödendi"): **Badge**; istersen içinde ya da yanında bir
  StatusDot ile.
- Bir tabloda evet / hayır / kısmen yanıtı: **CheckMark**.
- Bir şey yükleniyor: **Spinner**; sonsuza dek yanıp sönen nokta bir yükleniyor göstergesi değildir.
- Bir ikonun üstünde sayı (3 okunmamış): sayılı **Badge**.

## Nasıl çalışır

`StatusDot` bir kez çalışır ve metnin ortasına hizalanan, satır içi blok bir daire olan (varsayılan 0.5rem)
`<span class="m-status-dot">` döndürür. Her prop sinyal ya da erişimci olabilir; sınıflar ve ARIA öznitelikleri onu
izler.

- `tone`, rengi `--m-status-dot-c` CSS değişkeniyle belirler: `success` (varsayılan) yeşil, `danger` kırmızı, `warn`
  kehribar, `info` temanın bilgi rengi, `primary` temanın birincil rengi (ya da `m:color` vurgusu), `neutral` soluk
  gri.
- `m:color="brand-orange"` (ortak prop) ton rengini bir tema renk belirteciyle değiştirir.
- `pulse`: `true` ya da `"ring"`, noktanın çevresinde belirip kaybolan bir halka çizer; `"blink"` noktanın kendisini
  soldurur. İkisi de kullanıcı azaltılmış hareket tercih ettiğinde durur.
- `hollow`, dolu nokta yerine yüzey renginin üstünde o renkte 2px'lik bir halka çizer; ortasında alt öğeler (küçük bir
  ikon) için yer vardır.
- `label`: metin verilirse nokta `role="img"` ve `aria-label` alır; verilmezse (ya da boş metinse)
  `aria-hidden="true"` alır.
- Diğer öznitelikler (`title`, `id`, `data-*`) span'e geçer.

## Prop'lar

- `tone` — `"neutral"`, `"primary"`, `"info"`, `"success"` (varsayılan), `"warn"` ya da `"danger"`.
- `pulse` — `false` (varsayılan, durgun), `true` / `"ring"` (soluyan halka), `"blink"` (nokta belirip solar).
- `size` — `"xs"` (6px), `"sm"` (7px), `"md"` (8px, varsayılan) ya da `"lg"` (yaklaşık 10px).
- `label` — erişilebilir ad ("Online", "Derleme başarısız"). Verilmezse nokta süs amaçlıdır.
- `hollow` — `true` dolu nokta yerine halka çizer; alt öğeler (bir ikon) içine oturur. Halka nokta kadar küçüktür
  (`md`'de 0.5rem); içine bir işaret koyacaksan kendi sınıfınla daha büyük bir kutu ver.
- `children` — `hollow` ile, halkanın içindeki küçük işaret.
- `class` — noktaya eklenen sınıflar.

## Örnek

```tsx
import { StatusDot } from "march/ui";

type Member = { id: string; name: string; status: "online" | "away" | "offline" };
const tones = { online: "success", away: "warn", offline: "neutral" } as const;

function TeamList(props: { members: Member[]; deploying: boolean }) {
  return <section>
    <h3>
      {/* the word is visible, so the dot is decoration; it pulses while the deploy runs */}
      <StatusDot tone="info" pulse={props.deploying} /> {props.deploying ? "Deploying" : "Idle"}
    </h3>
    <ul>
      <For each={props.members} key="id">{(m) =>
        <li>
          {/* no visible status word here: the dot carries a label for screen readers */}
          <StatusDot tone={tones[m().status]} label={m().status} size="sm" />
          {m().name}
        </li>}
      </For>
    </ul>
  </section>;
}
```

## Erişilebilirlik ve klavye

Etiketli nokta etiketiyle birlikte `role="img"`'dir; ekran okuyucu "Online, Ada" der. Etiketsiz nokta
`aria-hidden`'dır: o zaman durum yanındaki metinde olmalıdır, çünkü yalnızca renk göremeyenlere ya da kırmızıyı
yeşilden ayıramayanlara ulaşmaz. Her nokta için ikisinden birini seç. Nokta odaklanamaz; `title` özniteliği fareyle bir
ipucu verir ama `label`'ın yerini tutmaz. Soluma ve yanıp sönme azaltılmış hareket tercihinde durur.

## Sık yapılan hatalar

- Durumu yalnızca renkle göstermek (metinsiz, etiketsiz bir nokta): bir `label` ya da görünür bir kelime ekle.
- `color="brand-orange"` yazmak: `color` özniteliği yok sayılır. Ortak prop olan `m:color="brand-orange"`'u kullan.
- Bir listedeki her noktayı soluk aldırmak: hareket ancak seyrekse işe yarar. Yalnızca şu an olan şeyi soluk aldır.
- Aynı durum için hem `label` hem görünür kelime kullanmak: ekran okuyucu iki kez söyler. Kelimeyi tut, etiketi kaldır.
