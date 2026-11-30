`scrollProgress`, kaydırma ilerlemesini 0 ile 1 arasında tepkisel bir değer olarak verir. Argümansız çağrılırsa tüm
sayfanın ne kadar kaydırıldığıdır; bir öğe verilirse o öğenin görünümden ne kadar geçtiğidir. Bir sinyal okuyan
fonksiyon olduğu için doğrudan JSX'te, türetilmiş değerlerde ve etkilerde kullanabilirsiniz; kişi kaydırdıkça sayfa
güncellenir.

## Ne zaman kullanılır

- Sayıyla sürülen ilerleme etiketi, halka ya da biraz kaydırınca beliren "yukarı çık" düğmesi: **scrollProgress**.
- Yalnızca kaydırmayla ölçeklenen ilerleme çubuğu: işin tamamını `scrollIndicator` yapar.
- Kaydırmayı izleyen animasyon: `scrollTimeline`.
- Sayıyı bir kez okumak: `scrollFraction`.

## Nasıl çalışır

Bir bileşen (ya da herhangi bir tepkisel sahip) içinde çağırırsınız. Bir sinyal oluşturur, pencerenin `scroll` ve
`resize` olaylarını (pasif) dinler ve kare başına en çok bir kez yeniden ölçer. Hemen bir kez ölçtüğü için ilk değer
doğrudur. Dinleyiciler mevcut sahibin temizliğiyle kaldırılır; elle bırakmanız gereken bir şey yoktur.

- Hedef yoksa: `scrollY / (scrollHeight - innerHeight)`, 0..1'e sabitlenir. Kaymayan sayfa 0 verir.
- Hedef öğe (ya da sonradan beliren öğe için onu döndüren bir fonksiyon): öğenin üst kenarı görünümün altına
  ulaştığında 0, alt kenarı üstten çıktığında 1. Yalnızca pencere kaydırması izlenir; kayan panel için `source` ile
  `scrollFraction` / `scrollIndicator` kullanın.

## Parametreler

- `target` — isteğe bağlı: bir `Element` ya da `() => Element | null`. Tüm sayfa için vermeyin.

## Dönüş değeri

`() => number` (0..1) fonksiyonu. Değeri okumak için çağırın; tepkisel kodun içindeki okumalar abone olur.

## Örnek

```tsx
import { scrollProgress } from "march/motion";

function ArticleHeader(props: { title: string }) {
  // 0..1 for the whole page
  const progress = scrollProgress();
  const percent = () => Math.round(progress() * 100);
  return (
    <header class="article-head">
      <h1>{props.title}</h1>
      <span class="read">{percent()}% read</span>
      {/* the button shows only after 30 % of the page */}
      <If when={progress() > 0.3}><button on:click={() => window.scrollTo({ top: 0 })}>Top</button></If>
    </header>
  );
}
```

## Sık yapılan hatalar

- Bileşen ya da etki dışında çağırmak: dinleyicileri kaldıracak kimse olmaz; bir sahibin olduğu yerde tutun.
- Henüz belgede olmayan bir öğe vermek: sonraki kaydırma ya da yeniden boyutlandırmaya kadar ilk değer 0'dır; her
  ölçümde bulunsun diye `() => el` verin.
- Panel kaydırması beklemek: yalnızca pencere izlenir.
