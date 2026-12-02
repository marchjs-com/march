`preloadSourceEditor()`, `SourceEditor`'ın kullandığı kod motorunu, bir düzenleyici ona ihtiyaç duymadan önce yüklemeye
başlar. Motor kendi parçasıdır (gzip ile yaklaşık 220 KB) ve sayfa başına bir kez indirilir; sayfadaki her
`SourceEditor` aynı promise'i bekler. Bir düzenleyicinin geleceğini tahmin edebildiğiniz yerde çağırın: imleç "Düzenleyicide
aç" düğmesinin üzerinde durunca, ilk ekrandan sonra tarayıcı boştayken ya da düzenleyici gösteren bir rota önceden
yüklenirken. O promise'i döndürür; düzenleyici içeren bir pencereyi göstermeden önce beklemek için de kullanılabilir.

```tsx
import { preloadSourceEditor, SourceEditor } from "march/ui";

<Button onPointerEnter={() => preloadSourceEditor()} onClick={() => $open = true}>Ayarları düzenle</Button>
<If when={$open}><SourceEditor bind:value={$config} language="json" /></If>
```

## Ne zaman kullanılır

- Düzenleyicinin bir tıklamadan sonra geldiği sayfa: indirmeyi üzerine gelince başlatın, düzenleyici hemen açılsın.
- Düzenleyici zaten sayfadaysa gerekmez: `SourceEditor` görünür olunca motoru kendisi yükler (`eager` hemen yükler).

## Nasıl çalışır

İlk çağrı motorun dinamik içe aktarımını başlatır ve promise'i saklar; sonraki çağrılar (ve düzenleyiciler) aynı
promise'i döndürür, hiçbir şey iki kez indirilmez. Başarısız bir yükleme onu bekleyen düzenleyicilerde görünür (yerlerinde
"Kod düzenleyici yüklenemedi." yazar).
