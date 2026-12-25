import type { WhatsNewItem, WhatsNewRelease } from '../services/whatsNew/whatsNewCore';

export type { WhatsNewItem, WhatsNewRelease };

export const WHATS_NEW_CONFIG: Record<string, WhatsNewRelease> = {
  '1.4.0': {
    version: '1.4.0',
    title: 'What’s New',
    items: [
      { number: '1', title: 'Card photos load faster after app updates' },
      { number: '2', title: 'Making several cards from one photo uses less data' },
      { number: '3', title: 'Fixed an issue that could sign you out' },
    ],
    localized: {
      'zh-TW': {
        title: '更新功能',
        items: [
          { number: '1', title: 'App 更新後，卡片照片載入更快' },
          { number: '2', title: '同一張照片做多張卡，上傳更省流量' },
          { number: '3', title: '修正有時會被自動登出的問題' },
        ],
      },
      'zh-CN': {
        title: '更新功能',
        items: [
          { number: '1', title: 'App 更新后，卡片照片加载更快' },
          { number: '2', title: '同一张照片做多张卡，上传更省流量' },
          { number: '3', title: '修复有时会被自动登出的问题' },
        ],
      },
      'en': {
        title: 'What’s New',
        items: [
          { number: '1', title: 'Card photos load faster after app updates' },
          { number: '2', title: 'Making several cards from one photo uses less data' },
          { number: '3', title: 'Fixed an issue that could sign you out' },
        ],
      },
      'ja': {
        title: '新機能',
        items: [
          { number: '1', title: 'アプリ更新後のカード写真の読み込みが速くなりました' },
          { number: '2', title: '1枚の写真から複数のカードを作るときの通信量を減らしました' },
          { number: '3', title: '自動的にログアウトされることがある問題を修正しました' },
        ],
      },
      'ko': {
        title: '새로운 기능',
        items: [
          { number: '1', title: '앱 업데이트 후 카드 사진이 더 빨리 열려요' },
          { number: '2', title: '사진 한 장으로 카드를 여러 장 만들 때 데이터를 덜 써요' },
          { number: '3', title: '가끔 자동으로 로그아웃되던 문제를 고쳤어요' },
        ],
      },
      'es': {
        title: 'Novedades',
        items: [
          { number: '1', title: 'Las fotos de las tarjetas cargan más rápido tras actualizar la app' },
          { number: '2', title: 'Crear varias tarjetas con una misma foto gasta menos datos' },
          { number: '3', title: 'Corregimos un error que podía cerrar tu sesión' },
        ],
      },
      'fr': {
        title: 'Nouveautés',
        items: [
          { number: '1', title: 'Les photos des cartes se chargent plus vite après une mise à jour' },
          { number: '2', title: 'Créer plusieurs cartes à partir d’une photo consomme moins de données' },
          { number: '3', title: 'Correction d’un problème qui pouvait vous déconnecter' },
        ],
      },
    },
  },
  '1.3.12': {
    version: '1.3.12',
    title: 'What’s New',
    items: [
      { number: '1', title: 'Reminders are now word quizzes' },
      { number: '2', title: 'Tap the “received” notification to crop right away' },
      { number: '3', title: 'Faster sharing to Nuances' },
    ],
    localized: {
      'zh-TW': {
        title: '更新功能',
        items: [
          { number: '1', title: '提醒通知改成單字小測驗' },
          { number: '2', title: '點分享的「收到」通知，直接開啟裁切' },
          { number: '3', title: '分享到 Nuances 更快了' },
        ],
      },
      'zh-CN': {
        title: '更新功能',
        items: [
          { number: '1', title: '提醒通知改成单词小测验' },
          { number: '2', title: '点分享的“收到”通知，直接打开裁切' },
          { number: '3', title: '分享到 Nuances 更快了' },
        ],
      },
      'en': {
        title: 'What’s New',
        items: [
          { number: '1', title: 'Reminders are now word quizzes' },
          { number: '2', title: 'Tap the “received” notification to crop right away' },
          { number: '3', title: 'Faster sharing to Nuances' },
        ],
      },
      'ja': {
        title: '新機能',
        items: [
          { number: '1', title: 'リマインダーが単語クイズになりました' },
          { number: '2', title: '共有後の「受け取り」通知をタップすると、すぐに切り抜きを開きます' },
          { number: '3', title: 'Nuancesへの共有が速くなりました' },
        ],
      },
      'ko': {
        title: '새로운 기능',
        items: [
          { number: '1', title: '알림이 단어 퀴즈로 바뀌었어요' },
          { number: '2', title: '공유 후 ‘받음’ 알림을 누르면 바로 자르기가 열려요' },
          { number: '3', title: 'Nuances로 공유가 더 빨라졌어요' },
        ],
      },
      'es': {
        title: 'Novedades',
        items: [
          { number: '1', title: 'Los recordatorios ahora son minipruebas de vocabulario' },
          { number: '2', title: 'Toca la notificación de «recibido» para recortar al instante' },
          { number: '3', title: 'Compartir con Nuances es más rápido' },
        ],
      },
      'fr': {
        title: 'Nouveautés',
        items: [
          { number: '1', title: 'Les rappels deviennent des quiz de vocabulaire' },
          { number: '2', title: 'Touchez la notification « reçu » pour recadrer aussitôt' },
          { number: '3', title: 'Partager vers Nuances est plus rapide' },
        ],
      },
    },
  },
  '1.3.11': {
    version: '1.3.11',
    title: 'What’s New',
    items: [
      { number: '1', title: 'Fixed the screen briefly going blank right after the app opens' },
      { number: '2', title: 'Card subjects now match the word you picked, without changing mid-generation' },
    ],
    localized: {
      'zh-TW': {
        title: '更新功能',
        items: [
          { number: '1', title: '修好 App 剛開啟時，畫面會突然閃一下空白的問題' },
          { number: '2', title: '卡片主詞現在會跟你選的字一致，生成途中不再跳來跳去' },
        ],
      },
      'zh-CN': {
        title: '更新功能',
        items: [
          { number: '1', title: '修复 App 刚打开时，画面会突然闪一下空白的问题' },
          { number: '2', title: '卡片主词现在会和你选的词一致，生成途中不再跳来跳去' },
        ],
      },
      'en': {
        title: 'What’s New',
        items: [
          { number: '1', title: 'Fixed the screen briefly going blank right after the app opens' },
          { number: '2', title: 'Card subjects now match the word you picked, without changing mid-generation' },
        ],
      },
      'ja': {
        title: '新機能',
        items: [
          { number: '1', title: 'アプリ起動直後に画面が一瞬真っ白になる問題を修正' },
          { number: '2', title: 'カードの見出し語が選んだ単語と一致し、生成中に変わらなくなりました' },
        ],
      },
      'ko': {
        title: '새로운 기능',
        items: [
          { number: '1', title: '앱을 연 직후 화면이 잠깐 비어 보이던 문제 수정' },
          { number: '2', title: '카드 표제어가 선택한 단어와 일치하고, 생성 중에 바뀌지 않습니다' },
        ],
      },
      'es': {
        title: 'Novedades',
        items: [
          { number: '1', title: 'Corregido: la pantalla se quedaba en blanco un instante al abrir la app' },
          { number: '2', title: 'El término de la tarjeta ahora coincide con la palabra elegida y ya no cambia durante la generación' },
        ],
      },
      'fr': {
        title: 'Nouveautés',
        items: [
          { number: '1', title: 'Correction : l’écran devenait brièvement vide juste après l’ouverture de l’app' },
          { number: '2', title: 'Le terme de la carte correspond désormais au mot choisi et ne change plus pendant la génération' },
        ],
      },
    },
  },
  '1.3.10': {
    version: '1.3.10',
    title: 'What’s New',
    items: [
      { number: '1', title: 'Fixed the Finish button not showing when you scroll mid-generation' },
      { number: '2', title: 'Shared items now appear in the Cache in the order you shared them' },
      { number: '3', title: 'Faster app start on a weak connection' },
    ],
    localized: {
      'zh-TW': {
        title: '更新功能',
        items: [
          { number: '1', title: '修好生成卡片途中滑動畫面後，沒有「完成」按鈕的問題' },
          { number: '2', title: '分享的內容現在會依分享順序排在暫存區' },
          { number: '3', title: '網路不好時，App 啟動更快' },
        ],
      },
      'zh-CN': {
        title: '更新功能',
        items: [
          { number: '1', title: '修复生成卡片途中滑动画面后，没有“完成”按钮的问题' },
          { number: '2', title: '分享的内容现在会按分享顺序排在暂存区' },
          { number: '3', title: '网络不好时，App 启动更快' },
        ],
      },
      'en': {
        title: 'What’s New',
        items: [
          { number: '1', title: 'Fixed the Finish button not showing when you scroll mid-generation' },
          { number: '2', title: 'Shared items now appear in the Cache in the order you shared them' },
          { number: '3', title: 'Faster app start on a weak connection' },
        ],
      },
      'ja': {
        title: '新機能',
        items: [
          { number: '1', title: 'カード生成中にスクロールすると「完了」ボタンが出ない問題を修正' },
          { number: '2', title: '共有した内容が共有した順番でキャッシュに並ぶように' },
          { number: '3', title: '電波が弱いときのアプリ起動を高速化' },
        ],
      },
      'ko': {
        title: '새로운 기능',
        items: [
          { number: '1', title: '카드 생성 중 스크롤하면 완료 버튼이 보이지 않던 문제 수정' },
          { number: '2', title: '공유한 항목이 공유한 순서대로 캐시에 표시됩니다' },
          { number: '3', title: '연결이 약할 때 앱 시작 속도 개선' },
        ],
      },
      'es': {
        title: 'Novedades',
        items: [
          { number: '1', title: 'Corregido: el botón Finalizar no aparecía al desplazar durante la generación' },
          { number: '2', title: 'Lo compartido ahora aparece en la Caché en el orden en que lo compartiste' },
          { number: '3', title: 'Inicio de la app más rápido con conexión débil' },
        ],
      },
      'fr': {
        title: 'Nouveautés',
        items: [
          { number: '1', title: 'Correction : le bouton Terminer n’apparaissait pas si l’on faisait défiler pendant la génération' },
          { number: '2', title: 'Les éléments partagés apparaissent dans le Cache dans l’ordre du partage' },
          { number: '3', title: 'Démarrage de l’app plus rapide avec une connexion faible' },
        ],
      },
    },
  },
  '1.3.9': {
    version: '1.3.9',
    title: 'What’s New',
    items: [
      {
        number: '1',
        title: 'Fixed cards not showing in the album they were assigned to',
      },
    ],
    localized: {
      'zh-TW': {
        title: '更新功能',
        items: [{ number: '1', title: '修好卡片加入相簿後沒有顯示的問題' }],
      },
      'zh-CN': {
        title: '更新功能',
        items: [{ number: '1', title: '修复卡片加入相册后没有显示的问题' }],
      },
      'en': {
        title: 'What’s New',
        items: [{ number: '1', title: 'Fixed cards not showing in the album they were assigned to' }],
      },
      'ja': {
        title: '新機能',
        items: [{ number: '1', title: 'アルバムに追加したカードが表示されない問題を修正' }],
      },
      'ko': {
        title: '새로운 기능',
        items: [{ number: '1', title: '앨범에 추가한 카드가 보이지 않던 문제 수정' }],
      },
      'es': {
        title: 'Novedades',
        items: [{ number: '1', title: 'Corregido: las tarjetas no aparecían en el álbum asignado' }],
      },
      'fr': {
        title: 'Nouveautés',
        items: [{ number: '1', title: 'Correction : les cartes n’apparaissaient pas dans l’album choisi' }],
      },
    },
  },
  '1.3.8': {
    version: '1.3.8',
    title: 'What’s New',
    items: [
      {
        number: '1',
        title: 'Improved share sheet notification time',
      },
      {
        number: '2',
        title: 'Optimized search animation',
      },
    ],
    localized: {
      'zh-TW': {
        title: '更新功能',
        items: [
          { number: '1', title: '分享選單的通知更快出現' },
          { number: '2', title: '更新搜尋動畫' },
        ],
      },
      'zh-CN': {
        title: '更新功能',
        items: [
          { number: '1', title: '分享菜单的通知更快出现' },
          { number: '2', title: '更新搜索动画' },
        ],
      },
      'en': {
        title: 'What’s New',
        items: [
          { number: '1', title: 'Improved share sheet notification time' },
          { number: '2', title: 'Optimized search animation' },
        ],
      },
      'ja': {
        title: '新機能',
        items: [
          { number: '1', title: '共有メニューの通知がより早く表示されるように' },
          { number: '2', title: '検索アニメーションの更新' },
        ],
      },
      'ko': {
        title: '새로운 기능',
        items: [
          { number: '1', title: '공유 메뉴 알림이 더 빨리 표시돼요' },
          { number: '2', title: '검색 애니메이션 업데이트' },
        ],
      },
      'es': {
        title: 'Novedades',
        items: [
          { number: '1', title: 'La notificación del menú de compartir aparece más rápido' },
          { number: '2', title: 'Animación de búsqueda actualizada' },
        ],
      },
      'fr': {
        title: 'Nouveautés',
        items: [
          { number: '1', title: 'La notification du menu de partage s’affiche plus vite' },
          { number: '2', title: 'Animation de recherche mise à jour' },
        ],
      },
    },
  },
  '1.3.7': {
    version: '1.3.7',
    title: 'What’s New',
    items: [
      {
        number: '1',
        title: 'Nuances is back in your share sheet',
      },
    ],
    localized: {
      'zh-TW': {
        title: '更新功能',
        items: [{ number: '1', title: '修好分享選單找不到 Nuances 的問題' }],
      },
      'zh-CN': {
        title: '更新功能',
        items: [{ number: '1', title: '修复分享菜单找不到 Nuances 的问题' }],
      },
      'en': {
        title: 'What’s New',
        items: [{ number: '1', title: 'Nuances is back in your share sheet' }],
      },
      'ja': {
        title: '新機能',
        items: [{ number: '1', title: '共有メニューに Nuances が表示されない問題を修正' }],
      },
      'ko': {
        title: '새로운 기능',
        items: [{ number: '1', title: '공유 메뉴에 Nuances가 보이지 않던 문제 수정' }],
      },
      'es': {
        title: 'Novedades',
        items: [{ number: '1', title: 'Nuances vuelve a aparecer en el menú de compartir' }],
      },
      'fr': {
        title: 'Nouveautés',
        items: [{ number: '1', title: 'Nuances réapparaît dans le menu de partage' }],
      },
    },
  },
  '1.3.6': {
    version: '1.3.6',
    title: 'What’s New',
    items: [
      {
        number: '1',
        title: 'Direct cropping for single photos',
      },
      {
        number: '2',
        title: 'Smoother photo picker & cropper',
      },
    ],
    localized: {
      'zh-TW': {
        title: '更新功能',
        items: [
          { number: '1', title: '單張圖片直接進入裁切製卡' },
          { number: '2', title: '圖片選取與裁切更流暢穩定' },
        ],
      },
      'zh-CN': {
        title: '更新功能',
        items: [
          { number: '1', title: '单张图片直接进入裁剪制卡' },
          { number: '2', title: '图片选取与裁剪更流畅稳定' },
        ],
      },
      'en': {
        title: 'What’s New',
        items: [
          { number: '1', title: 'Direct cropping for single photos' },
          { number: '2', title: 'Smoother photo picker & cropper' },
        ],
      },
      'ja': {
        title: '新機能',
        items: [
          { number: '1', title: '選択画像を直接トリミング製カード' },
          { number: '2', title: '画像選択とトリミングの安定化' },
        ],
      },
      'ko': {
        title: '새로운 기능',
        items: [
          { number: '1', title: '단일 사진 선택 즉시 자르기' },
          { number: '2', title: '사진 선택 및 자르기 안정성 향상' },
        ],
      },
      'es': {
        title: 'Novedades',
        items: [
          { number: '1', title: 'Recorte directo para fotos únicas' },
          { number: '2', title: 'Selector y recorte de fotos más fluido' },
        ],
      },
      'fr': {
        title: 'Nouveautés',
        items: [
          { number: '1', title: 'Recadrage direct d’une photo' },
          { number: '2', title: 'Sélection et recadrage de photos fluidifiés' },
        ],
      },
    },
  },
  '1.3.5': {
    version: '1.3.5',
    title: 'What’s New',
    items: [
      {
        number: '1',
        title: 'Pronunciation records in quizzes',
      },
      {
        number: '2',
        title: 'Faster audio loading & caching',
      },
      {
        number: '3',
        title: 'Smoother card flips & creation',
      },
    ],
    localized: {
      'zh-TW': {
        title: '更新功能',
        items: [
          { number: '1', title: '測驗同步紀錄發音成果' },
          { number: '2', title: '發音即時快取與預載播放' },
          { number: '3', title: '翻卡與製作卡片更流暢' },
        ],
      },
      'zh-CN': {
        title: '更新功能',
        items: [
          { number: '1', title: '测验同步记录发音成果' },
          { number: '2', title: '发音即时缓存与预载播放' },
          { number: '3', title: '翻卡与制作卡片更流畅' },
        ],
      },
      'en': {
        title: 'What’s New',
        items: [
          { number: '1', title: 'Pronunciation records in quizzes' },
          { number: '2', title: 'Faster audio loading & caching' },
          { number: '3', title: 'Smoother card flips & creation' },
        ],
      },
      'ja': {
        title: '新機能',
        items: [
          { number: '1', title: 'クイズの発音スコアを自動記録' },
          { number: '2', title: '音声キャッシュと即時読み込み' },
          { number: '3', title: 'カード作成と反転をより快適に' },
        ],
      },
      'ko': {
        title: '새로운 기능',
        items: [
          { number: '1', title: '퀴즈 발음 기록 자동 동기화' },
          { number: '2', title: '빠른 발음 캐싱 및 즉시 로딩' },
          { number: '3', title: '카드 생성 및 뒤집기 동작 개선' },
        ],
      },
      'es': {
        title: 'Novedades',
        items: [
          { number: '1', title: 'Registro de pronunciación en cuestionarios' },
          { number: '2', title: 'Carga y caché de audio más rápida' },
          { number: '3', title: 'Creación y giro de tarjetas más fluido' },
        ],
      },
      'fr': {
        title: 'Nouveautés',
        items: [
          { number: '1', title: 'Suivi de la prononciation dans les quiz' },
          { number: '2', title: 'Mise en cache et lecture audio accélérées' },
          { number: '3', title: 'Création et retournement de cartes fluidifiés' },
        ],
      },
    },
  },
  '1.3.4': {
    version: '1.3.4',
    title: '更新功能',
    items: [
      {
        number: '1',
        title: 'App-wide text size control in font settings',
      },
      {
        number: '2',
        title: 'Pronunciation coach with live waveform & IPA',
      },
      {
        number: '3',
        title: 'Smoother quiz feedback and instant card loading',
      },
    ],
  },
  '1.3.3': {
    version: '1.3.3',
    title: '更新功能',
    items: [
      {
        number: '1',
        title: '原生高品質語音發音',
      },
      {
        number: '2',
        title: '離線智慧快取',
      },
      {
        number: '3',
        title: '複習排程與同步穩定性',
      },
    ],
  },
};
