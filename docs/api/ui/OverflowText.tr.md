`OverflowText` bir metni tek satırda tutar ve yalnızca kutusuna sığmayacak kadar uzunsa kaydırarak gizli kısmın
okunmasını sağlar: sekmedeki uzun bir dosya adı, oynatıcıdaki şarkı adı, kesilen bir menü öğesi. Sığan metin yerinde
durur ve hiçbir maliyeti yoktur. Metin kesik durduğu sürece gizli kenar solar (ya da üç nokta gösterir); okuyucu
devamı olduğunu anlar. **ClampText**'in tek satırlık karşılığıdır; **Marquee** ise aynı bileşenin hep dönen kayan yazı
ayarıdır.

## Ne zaman kullanılır

- Yerinden uzun olabilecek tek satırlık etiket (sekmeler, liste satırları, kenar çubuğu öğeleri, kartlar):
  **OverflowText**.
- Ekranda olduğu sürece hareket eden haber bandı ya da sonsuz logo şeridi: **Marquee**.
- "Devamı" ile birkaç satıra katlanması gereken paragraf: **ClampText**.
- İkinci satıra rahatça kayabilecek etiket: düz metin; gereksiz hareket ekleme.

## Nasıl çalışır

`OverflowText`, içinde bir iz (track) ve metnini taşıyan öğe bulunan `span.m-marquee` (`dir="auto"` ile) döndürür.
Geri kalan her şey öğe belgeye girdikten sonra olur.

- Ölçüm: kutu ve metin üzerindeki bir ResizeObserver boyutları bildirir; taşma mesafesi
  `item.scrollWidth - box.clientWidth` olur. Bir pikselden büyükse kök `is-overflow` alır (solma ya da üç nokta
  görünür). Çok sayıda örnek tek turda ölçülür (önce bütün okumalar, sonra bütün yazmalar); 50 sekmeli bir dock
  sayfayı bir kez yerleştirir.
- Tetikleyiciler ne zaman hareket edebileceğini belirler: `hover` ve `focus` (varsayılan) bir ev sahibi öğeyi dinler;
  varsayılan olarak çevresindeki en yakın `a`, `button`, `li`, `label`, `summary`, `[tabindex]`, `[role=option]`,
  `[role=menuitem]` ya da `[role=tab]`. Böylece satırın tamamının üzerine gelmek başlığı kaydırır. `always` hep
  hareket eder; `visible` ekranda olduğu sürece (IntersectionObserver). `play` ek bir koşuldur (seçili öğe kaymaya
  devam etsin).
- Yalnızca taşıyorsa, tetiklenmişse, `disabled` değilse ve kullanıcı azaltılmış hareket istememişse hareket eder.
  `delay` ms sonra kaydırma kodu yüklenir (kendi küçük parçası; bir metin taşar taşmaz önceden alınır) ve iz yalnızca
  `transform` üzerinde, Web Animations API ile, hareket motorunun içinden canlandırılır; genel hız ve "hepsini durdur"
  geçerlidir. Tetik bitince animasyon iptal olur ve metin başa döner.
- Kipler: `bounce` sona gider, `pause` ms bekler, geri döner, bekler ve tekrarlar. `once` bunu bir kez yapar. `loop`
  bir ayraç ve `aria-hidden` bir kopya ekler, kayan yazı gibi sonsuz ve sabit hızla kayar.
- Sağdan sola metin ters yöne kayar; solma mantıksal kenarlarda durur.
- Azaltılmış harekette hiç kıpırdamaz: son kenar solar (ya da üç nokta çıkar), metnin tamamı öğenin `title` ipucu olur.
- `duplicate` içeriği öğenin içinde tekrarlar (`.m-marquee-unit` ve etkisiz, `aria-hidden` kopyaları); kısa bir şerit
  kutusundan geniş olur ve boşluksuz döner.
- Gözlemciler, dinleyiciler, zamanlayıcılar ve animasyon, sahibi (`<If>` dalı, `<For>` satırı) kaldırılınca temizlenir.

## Prop'lar

- `text` — metin (dizgi ya da erişimci). Verilmezse `children` kullanılır (herhangi bir düğüm).
- `trigger` — `"hover"`, `"focus"`, `"always"`, `"visible"` ya da bunların listesi. Varsayılan `["hover", "focus"]`.
- `mode` — `"bounce"` (varsayılan), `"loop"` ya da `"once"`.
- `speed` — saniyede piksel, varsayılan `40` (en az 5).
- `pause` — her uçta bekleme, ms, varsayılan `1000`.
- `delay` — tetikten sonra harekete geçmeden önce bekleme, ms, varsayılan `250`.
- `easing` — `bounce` / `once` içinde her gidişin CSS eğrisi, varsayılan `"ease-in-out"`. Döngü hep doğrusaldır.
- `separator` — döngü kopyaları arasında: metin ya da düğüm, varsayılan `"•"`; `false` araya hiçbir şey koymaz.
- `duplicate` — sonsuz şerit: `true` genişliği dolduracak kadar kopya ekler (en az bir, en çok 24); sayı tam o kadar.
- `disabled` — `true` (ya da erişimci) hiç kaydırmaz; metin solma ya da üç noktayla kırpık kalır.
- `fade` — kırpılan kenarı soldurur (varsayılan `true`); `false` yerine üç nokta gösterir.
- `play` — erişimci; doğru olduğu sürece üzerine gelme ya da odaktan bağımsız olarak metin kayar.
- `host` — üzerine gelme / odağı kaymayı başlatan öğe (ya da onu döndüren fonksiyon).
- `class` — ek sınıflar. Diğer öznitelikler (`id`, `aria-*`, `data-*`) kök span'e geçer.

## Örnek

```tsx
import { OverflowText } from "march/ui";
import { For } from "march";

function FileTabs(props: { files: { id: string; name: string }[]; active: () => string; open: (id: string) => void }) {
  return <div role="tablist" class="tabs">
    <For each={props.files} key="id">{(f) =>
      <button role="tab" aria-selected={props.active() === f().id} on:click={() => props.open(f().id)}>
        {/* scrolls when the tab is hovered or focused; the active tab keeps scrolling */}
        <OverflowText text={f().name} play={() => props.active() === f().id} />
      </button>
    }</For>
  </div>;
}

function NowPlaying(props: { title: () => string; motion: () => boolean }) {
  // a long title travels to the end and back once each time it comes into view; never when motion is off
  return <OverflowText text={props.title} trigger="visible" mode="once" disabled={() => !props.motion()} />;
}
```

## Erişilebilirlik ve klavye

Ekran okuyucular metni bir kez okur: döngü ve `duplicate` kopyaları `aria-hidden` ve `inert` olduğundan içlerindeki
bağlantılar ne okunur ne odak alır. `focus` tetikleyicisi sayesinde Tab ile satıra gelen klavye kullanıcısı fare
kullanıcısıyla aynı kaymayı görür. `prefers-reduced-motion` bütün hareketi durdurur ve metnin tamamını ipucuna koyar.
`dir="auto"` karışık yazıları doğru sırada tutar.

## Sık yapılan hatalar

- Genişlik sınırı olmayan bir kutuya koymak: büyüyebilen bir flex öğesinde kutu genişler ve hiçbir şey taşmaz. Üst
  öğeye `min-width: 0` ya da sabit bir genişlik ver.
- Sığan metnin kaymasını beklemek: o zaman bilerek hiç kıpırdamaz. Hep hareket etmesi gereken şerit için
  `duplicate` ile `Marquee` kullan.
- Kendi `@keyframes` kayan yazını yazmak: azaltılmış hareketi, sağdan solu ve hareket motorunun genel durdurmasını
  yok sayar.
- `mode`, `trigger` ya da `duplicate` değerini sonradan değiştirmek: bileşen kurulurken bir kez okunurlar (`speed`,
  `pause`, `easing` ve `separator` her başlangıçta yeniden okunan düz değerlerdir, canlı değildir).
