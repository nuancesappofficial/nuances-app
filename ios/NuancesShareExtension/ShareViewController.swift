enum ShareReceiptCopy {
    /// Shown when everything shared was saved.
    static func message(for language: String) -> String {
        switch language {
        case "zh-TW", "zh-CN":
            return "收到🫡"
        case "ja":
            return "またあとで"
        case "ko":
            return "이따 봐요"
        case "es":
            return "Nos vemos luego"
        case "fr":
            return "À plus tard"
        default:
            return "Catch you later"
        }
    }

    /// Shown only when photos are still loading after a short wait
    /// (for example, originals that live in iCloud).
    static func loading(for language: String) -> String {
        switch language {
        case "zh-TW":
            return "收到了，照片還在載入…"
        case "zh-CN":
            return "收到了，照片还在加载…"
        case "ja":
            return "受け取りました。写真を読み込み中…"
        case "ko":
            return "받았어요. 사진 불러오는 중…"
        case "es":
            return "¡Recibido! Cargando fotos…"
        case "fr":
            return "Bien reçu ! Chargement des photos…"
        default:
            return "Got it, still loading photos…"
        }
    }

    /// Some photos were saved, the rest never loaded.
    static func partial(for language: String, saved: Int, total: Int) -> String {
        switch language {
        case "zh-TW":
            return "收到 \(saved)/\(total) 張，其他沒載到"
        case "zh-CN":
            return "收到 \(saved)/\(total) 张，其他没加载到"
        case "ja":
            return "\(total)枚中\(saved)枚を受け取りました。残りは読み込めませんでした"
        case "ko":
            return "\(total)장 중 \(saved)장 받았어요. 나머지는 못 불러왔어요"
        case "es":
            return "Recibidas \(saved) de \(total) fotos; el resto no cargó"
        case "fr":
            return "\(saved) photo(s) sur \(total) reçue(s) ; le reste n'a pas chargé"
        default:
            return "Got \(saved) of \(total) photos; the rest didn't load"
        }
    }

    /// No photo loaded at all.
    static func failed(for language: String) -> String {
        switch language {
        case "zh-TW":
            return "照片沒載到，有網路時再分享一次"
        case "zh-CN":
            return "照片没加载到，有网络时再分享一次"
        case "ja":
            return "写真を読み込めませんでした。電波のある場所でもう一度共有してください"
        case "ko":
            return "사진을 불러오지 못했어요. 인터넷이 될 때 다시 공유해 주세요"
        case "es":
            return "No se cargaron las fotos. Vuelve a compartirlas cuando tengas conexión"
        case "fr":
            return "Les photos n'ont pas chargé. Partage-les à nouveau une fois connecté"
        default:
            return "Photos didn't load. Share again when you're online"
        }
    }

    static func openAppPrompt(for language: String) -> (message: String, action: String) {
        switch language {
        case "zh-TW":
            return ("請先開啟 Nuances 並登入，再重新分享一次。", "好")
        case "zh-CN":
            return ("请先打开 Nuances 并登录，再重新分享一次。", "好")
        case "ja":
            return ("Nuances を開いてログインしてから、もう一度共有してください。", "OK")
        case "ko":
            return ("Nuances를 열어 로그인한 후 다시 공유해 주세요.", "확인")
        case "es":
            return ("Abre Nuances e inicia sesión; luego vuelve a compartir.", "OK")
        case "fr":
            return ("Ouvrez Nuances et connectez-vous, puis partagez à nouveau.", "OK")
        default:
            return ("Open Nuances and sign in, then share again.", "OK")
        }
    }
}


import UIKit
import Social
import UniformTypeIdentifiers
import MobileCoreServices
import UserNotifications
import ImageIO

class ShareViewController: UIViewController {
    
    private let appGroupID = "group.com.jeffenglishlearning.nuances.v2"
    private let maxImageCount = 10
    private let maxTextLength = 2000
    private let maxImageEdge: CGFloat = 1920.0
    private var didCloseExtension = false
    private var didPresentOpenAppPrompt = false
    // One id per share, so a later message replaces the earlier one in place.
    private let receiptNotificationID = "nuances-share-receipt-\(UUID().uuidString)"

    private let uiLanguageKey = "nuances_ui_language"
    // The sheet closes this long after the haptic, so its second tap plays.
    // The receipt request keeps the process alive on its own (see
    // keepAliveUntilDone), so closing never waits on the notification daemon.
    private let closeDelayAfterHaptics: TimeInterval = 0.15
    // Main queue only. Fetched once, as soon as the extension loads.
    private var notificationAuthorizationStatus: UNAuthorizationStatus?
    private var notificationAuthorizationWaiters: [(UNAuthorizationStatus) -> Void] = []
    // Photos: the receipt (two haptic taps + notification) goes out the moment the
    // share is accepted, while the images keep processing. Main queue only.
    private var didPostEarlyReceipt = false
    private var earlyReceiptPostedAt: Date?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .clear
        // Open the notification daemon connection while the shared items load,
        // so posting the receipt later is a single local request.
        withNotificationAuthorization { _ in }
        if hasActiveUser() {
            handleSharedContent()
        }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        if !hasActiveUser() {
            presentOpenAppPrompt()
        }
    }

    private func hasActiveUser() -> Bool {
        let userID = UserDefaults(suiteName: appGroupID)?.string(forKey: "active_user_id")
        return !(userID ?? "").isEmpty
    }

    // Without a signed-in owner the share cannot be queued. Say so instead of
    // closing silently, which would look like the share worked and then vanished.
    private func presentOpenAppPrompt() {
        guard !didPresentOpenAppPrompt else { return }
        didPresentOpenAppPrompt = true
        let copy = ShareReceiptCopy.openAppPrompt(for: promptLanguage())
        let alert = UIAlertController(title: "Nuances", message: copy.message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: copy.action, style: .default) { [weak self] _ in
            self?.closeExtension(success: false)
        })
        present(alert, animated: true)
    }

    private func promptLanguage() -> String {
        if let saved = UserDefaults(suiteName: appGroupID)?.string(forKey: uiLanguageKey) {
            return saved
        }
        let preferred = Locale.preferredLanguages.first ?? "en"
        if preferred.hasPrefix("zh-Hans") { return "zh-CN" }
        if preferred.hasPrefix("zh") { return "zh-TW" }
        return String(preferred.prefix(2))
    }
    
    private func handleSharedContent() {
        // The share sheet must never remain on screen indefinitely, even when
        // an item provider or notification daemon fails to call back.
        scheduleCloseFallback(after: 15.0)

        guard let extensionItems = extensionContext?.inputItems as? [NSExtensionItem],
              !extensionItems.isEmpty else {
            self.closeExtension(success: false)
            return
        }

        let attachments = extensionItems
            .compactMap { $0.attachments }
            .flatMap { $0 }

        guard !attachments.isEmpty else {
            self.closeExtension(success: false)
            return
        }
        
        NSLog("[NuancesShareExtension] attachments count: \(attachments.count)")

        // 判斷分享類型：文字/連結或圖片
        let textAttachments = attachments.filter {
            self.preferredTextTypeIdentifier(for: $0) != nil
        }
        let imageAttachments = attachments.filter {
            $0.canLoadObject(ofClass: UIImage.self) || self.preferredImageTypeIdentifier(for: $0) != nil
        }

        if !imageAttachments.isEmpty {
            handleImageShare(imageAttachments)
        } else if !textAttachments.isEmpty {
            handleTextShare(textAttachments)
        } else {
            self.closeExtension(success: false)
        }
    }
    
    // MARK: - 處理純文字分享
    private func handleTextShare(_ attachments: [NSItemProvider]) {
        let limitedAttachments = Array(attachments.prefix(maxQueuedItems))
        var processedTexts: [String] = []
        let processedTextsQueue = DispatchQueue(label: "com.nuances.shareExtension.processedTexts")
        let dispatchGroup = DispatchGroup()
        scheduleCloseFallback(after: 8.0)

        for attachment in limitedAttachments {
            guard let typeIdentifier = preferredTextTypeIdentifier(for: attachment) else {
                continue
            }
            dispatchGroup.enter()
            attachment.loadItem(forTypeIdentifier: typeIdentifier, options: nil) { [weak self] (data, error) in
                defer { dispatchGroup.leave() }
                guard let self = self else { return }
                
                if let error = error {
                    print("Error loading text: \(error)")
                    return
                }
                
                var textContent = ""
                if let text = data as? String {
                    textContent = text
                } else if let url = data as? URL, url.isFileURL, let text = try? String(contentsOf: url) {
                    // Only local files: String(contentsOf:) on a web URL downloads the page.
                    textContent = text
                } else if let url = data as? URL {
                    textContent = url.absoluteString
                } else if let attributedText = data as? NSAttributedString {
                    textContent = attributedText.string
                }
                
                // 套用字數限制
                if textContent.count > self.maxTextLength {
                    textContent = String(textContent.prefix(self.maxTextLength))
                }
                
                let normalized = textContent.trimmingCharacters(in: .whitespacesAndNewlines)
                if !normalized.isEmpty {
                    processedTextsQueue.sync {
                        processedTexts.append(normalized)
                    }
                }
            }
        }

        dispatchGroup.notify(queue: .main) { [weak self] in
            guard let self = self else { return }
            let finalTexts = processedTextsQueue.sync { processedTexts }
            if finalTexts.isEmpty {
                self.closeExtension(success: false)
                return
            }

            let savedCount = finalTexts.reduce(into: 0) { count, text in
                if self.saveTextToSharedStorage(text) {
                    count += 1
                }
            }
            guard savedCount > 0 else {
                NSLog("[NuancesShareExtension] text was decoded but App Group storage was unavailable")
                self.closeExtension(success: false)
                return
            }
            NSLog("[NuancesShareExtension] saved text items: \(savedCount)")
            self.postNativeReceiptThenClose(success: true, acceptedCount: savedCount)
        }
    }
    
    // MARK: - 處理圖片分享
    private func handleImageShare(_ attachments: [NSItemProvider]) {
        // Saving can only fail for these reasons, so check them before any
        // receipt is shown: a receipt must never promise what can't be saved.
        guard canQueueSharedContent() else {
            NSLog("[NuancesShareExtension] cannot queue images: App Group or signed-in user missing")
            self.closeExtension(success: false)
            return
        }

        let limitedAttachments = Array(attachments.prefix(maxImageCount))
        let totalCount = limitedAttachments.count
        let startedAt = Date()
        var processedImages: [String] = []
        let processedImagesQueue = DispatchQueue(label: "com.nuances.shareExtension.processedImages")
        let finalizationQueue = DispatchQueue(label: "com.nuances.shareExtension.imageFinalization")
        let dispatchGroup = DispatchGroup()
        var didFinalize = false

        // Acknowledge right away: loading and re-encoding photos can take a while
        // (originals in iCloud, many photos), and the receipt should feel instant.
        postEarlyReceipt()

        let finalize: (String) -> Void = { [weak self] reason in
            finalizationQueue.async {
                guard let self = self, !didFinalize else { return }
                didFinalize = true
                let finalImages = processedImagesQueue.sync { processedImages }
                DispatchQueue.main.async {
                    let elapsedMs = Int(Date().timeIntervalSince(startedAt) * 1000)
                    let language = self.currentUILanguage()
                    guard !finalImages.isEmpty, self.saveImagesToSharedStorage(finalImages) else {
                        NSLog("[NuancesShareExtension] no image items saved, reason: \(reason), \(elapsedMs)ms")
                        self.postNativeReceiptThenClose(
                            success: false,
                            acceptedCount: 0,
                            message: ShareReceiptCopy.failed(for: language)
                        )
                        return
                    }
                    let message = finalImages.count < totalCount
                        ? ShareReceiptCopy.partial(for: language, saved: finalImages.count, total: totalCount)
                        : ShareReceiptCopy.message(for: language)
                    NSLog("[NuancesShareExtension] saved image items: \(finalImages.count)/\(totalCount), reason: \(reason), \(elapsedMs)ms")
                    self.postNativeReceiptThenClose(success: true, acceptedCount: finalImages.count, message: message)
                }
            }
        }

        for attachment in limitedAttachments {
            dispatchGroup.enter()
            loadShareableJPEG(from: attachment, timeout: 10.0) { [weak self] jpegData in
                defer { dispatchGroup.leave() }
                guard let self = self else { return }
                guard let jpegData = jpegData,
                      let savedPath = self.saveImageToSharedContainer(jpegData) else {
                    NSLog("[NuancesShareExtension] image provider produced no usable image")
                    return
                }
                processedImagesQueue.sync {
                    processedImages.append(savedPath)
                }
            }
        }

        dispatchGroup.notify(queue: .main) {
            finalize("all image providers completed")
        }

        DispatchQueue.main.asyncAfter(deadline: .now() + (totalCount > 1 ? 18.0 : 10.0)) {
            finalize("image pack timeout")
        }
    }

    private func canQueueSharedContent() -> Bool {
        guard let userDefaults = UserDefaults(suiteName: appGroupID),
              let ownerUserID = userDefaults.string(forKey: "active_user_id"),
              !ownerUserID.isEmpty,
              FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroupID) != nil else {
            return false
        }
        return true
    }

    /// Produces the JPEG that gets queued: at most `maxImageEdge` px, quality 0.85.
    private func loadShareableJPEG(from provider: NSItemProvider, timeout: TimeInterval, completion: @escaping (Data?) -> Void) {
        let completionLock = NSLock()
        var didComplete = false
        let completeOnce: (Data?) -> Void = { data in
            completionLock.lock()
            guard !didComplete else {
                completionLock.unlock()
                return
            }
            didComplete = true
            completionLock.unlock()
            completion(data)
        }

        DispatchQueue.global(qos: .utility).asyncAfter(deadline: .now() + timeout) {
            NSLog("[NuancesShareExtension] image provider timed out after \(timeout)s")
            completeOnce(nil)
        }

        // First choice: the in-memory image the host app prepares for sharing
        // (what the original, fast version used). Photos hands this over quickly;
        // asking for the original file instead can wait on the full-size asset
        // (iCloud download or a full export) and held the receipt back.
        if provider.canLoadObject(ofClass: UIImage.self) {
            let startedAt = Date()
            provider.loadObject(ofClass: UIImage.self) { [weak self] object, error in
                guard let self = self else {
                    completeOnce(nil)
                    return
                }
                if let image = object as? UIImage,
                   let resized = self.compressAndResizeImage(image),
                   let data = resized.jpegData(compressionQuality: 0.85) {
                    NSLog("[NuancesShareExtension] timing: UIImage path \(Int(Date().timeIntervalSince(startedAt) * 1000))ms")
                    completeOnce(data)
                    return
                }
                if let error = error {
                    NSLog("[NuancesShareExtension] loadObject UIImage failed: \(error.localizedDescription)")
                }
                self.loadShareableJPEGFromFile(provider, completion: completeOnce)
            }
            return
        }

        loadShareableJPEGFromFile(provider, completion: completeOnce)
    }

    /// Fallback: read the file and let ImageIO decode straight to the target size.
    private func loadShareableJPEGFromFile(_ provider: NSItemProvider, completion: @escaping (Data?) -> Void) {
        let startedAt = Date()
        let typeIdentifier = preferredImageTypeIdentifier(for: provider) ?? UTType.image.identifier
        provider.loadFileRepresentation(forTypeIdentifier: typeIdentifier) { [weak self] url, error in
            guard let self = self else {
                completion(nil)
                return
            }
            // The file is only valid inside this handler, so read it here.
            if let url = url, let data = self.downsampledJPEG(at: url) {
                NSLog("[NuancesShareExtension] timing: file path \(Int(Date().timeIntervalSince(startedAt) * 1000))ms")
                completion(data)
                return
            }
            if let error = error {
                NSLog("[NuancesShareExtension] loadFileRepresentation failed: \(error.localizedDescription)")
            }
            self.loadImageItemData(from: provider, typeIdentifier: typeIdentifier) { data in
                guard let image = data.flatMap(UIImage.init(data:)),
                      let resized = self.compressAndResizeImage(image) else {
                    completion(nil)
                    return
                }
                completion(resized.jpegData(compressionQuality: 0.85))
            }
        }
    }

    private func downsampledJPEG(at url: URL) -> Data? {
        let sourceOptions = [kCGImageSourceShouldCache: false] as CFDictionary
        guard let source = CGImageSourceCreateWithURL(url as CFURL, sourceOptions) else { return nil }
        let thumbnailOptions = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceThumbnailMaxPixelSize: Int(maxImageEdge),
        ] as CFDictionary
        guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, thumbnailOptions) else { return nil }
        let output = NSMutableData()
        guard let destination = CGImageDestinationCreateWithData(output, UTType.jpeg.identifier as CFString, 1, nil) else {
            return nil
        }
        CGImageDestinationAddImage(destination, image, [kCGImageDestinationLossyCompressionQuality: 0.85] as CFDictionary)
        guard CGImageDestinationFinalize(destination) else { return nil }
        return output as Data
    }

    private func loadImageItemData(from provider: NSItemProvider, typeIdentifier: String, completion: @escaping (Data?) -> Void) {
        provider.loadItem(forTypeIdentifier: typeIdentifier, options: nil) { data, error in
            if let error = error {
                NSLog("[NuancesShareExtension] loadItem image failed: \(error.localizedDescription)")
                completion(nil)
                return
            }

            if let url = data as? URL {
                // Only local files: Data(contentsOf:) on a web URL downloads it,
                // which holds the receipt and fails offline.
                completion(url.isFileURL ? try? Data(contentsOf: url) : nil)
            } else if let image = data as? UIImage {
                completion(image.jpegData(compressionQuality: 0.8))
            } else if let dataObj = data as? Data {
                completion(dataObj)
            } else {
                completion(nil)
            }
        }
    }

    private func preferredImageTypeIdentifier(for provider: NSItemProvider) -> String? {
        let identifiers = provider.registeredTypeIdentifiers
        let concreteIdentifier = identifiers.first { identifier in
            guard let type = UTType(identifier) else { return false }
            return type.conforms(to: .image)
        }
        if let concreteIdentifier = concreteIdentifier {
            return concreteIdentifier
        }
        if provider.hasItemConformingToTypeIdentifier(UTType.image.identifier) {
            return UTType.image.identifier
        }
        return nil
    }

    private func preferredTextTypeIdentifier(for provider: NSItemProvider) -> String? {
        let candidates = [
            UTType.plainText.identifier,
            UTType.text.identifier,
            UTType.url.identifier,
        ]
        return candidates.first { provider.hasItemConformingToTypeIdentifier($0) }
    }
    
    // MARK: - 圖片壓縮（避免 120MB OOM）
    private func compressAndResizeImage(_ image: UIImage) -> UIImage? {
        let size = image.size
        let maxEdge = max(size.width, size.height)
        
        if maxEdge <= maxImageEdge {
            return image
        }
        
        let scale = maxImageEdge / maxEdge
        let newSize = CGSize(width: size.width * scale, height: size.height * scale)
        
        UIGraphicsBeginImageContextWithOptions(newSize, false, 1.0)
        image.draw(in: CGRect(origin: .zero, size: newSize))
        let resizedImage = UIGraphicsGetImageFromCurrentImageContext()
        UIGraphicsEndImageContext()
        
        return resizedImage
    }
    
    // MARK: - 儲存圖片到共享容器
    private func saveImageToSharedContainer(_ imageData: Data) -> String? {
        guard let containerURL = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: appGroupID) else {
            return nil
        }
        
        let sharedMediaDir = containerURL.appendingPathComponent("Library/Caches/SharedMedia", isDirectory: true)
        
        // 確保目錄存在
        try? FileManager.default.createDirectory(at: sharedMediaDir, withIntermediateDirectories: true)
        
        let fileName = "\(UUID().uuidString).jpg"
        let fileURL = sharedMediaDir.appendingPathComponent(fileName)
        
        do {
            try imageData.write(to: fileURL)
            return fileURL.path
        } catch {
            print("Error saving image: \(error)")
            return nil
        }
    }
    
    private let maxQueuedItems = 50
    
    private func readExistingItems(_ userDefaults: UserDefaults, ownerUserID: String) -> [[String: Any]] {
        guard let existing = userDefaults.dictionary(forKey: "shared_content") else { return [] }
        guard existing["owner_user_id"] as? String == ownerUserID else { return [] }
        if let items = existing["items"] as? [[String: Any]], !items.isEmpty { return items }
        if let type = existing["type"] as? String {
            if type == "text", let content = existing["content"] as? String {
                return [["type": "text", "content": content]]
            }
            if type == "image", let images = existing["images"] as? [String] {
                return [["type": "image", "images": images]]
            }
        }
        return []
    }
    
    private func writeItemsToSharedStorage(_ items: [[String: Any]], ownerUserID: String) -> Bool {
        guard let userDefaults = UserDefaults(suiteName: appGroupID) else {
            NSLog("[NuancesShareExtension] App Group UserDefaults is unavailable")
            return false
        }
        guard userDefaults.string(forKey: "active_user_id") == ownerUserID else {
            NSLog("[NuancesShareExtension] refusing to queue content after account owner changed")
            return false
        }
        let metadata: [String: Any] = [
            "items": items,
            "timestamp": Date().timeIntervalSince1970,
            "owner_user_id": ownerUserID
        ]
        userDefaults.set(metadata, forKey: "shared_content")
        userDefaults.synchronize()
        return userDefaults.dictionary(forKey: "shared_content") != nil
    }
    
    // MARK: - 儲存文字到 UserDefaults（累加至既有隊列）
    private func saveTextToSharedStorage(_ text: String) -> Bool {
        guard let userDefaults = UserDefaults(suiteName: appGroupID) else {
            NSLog("[NuancesShareExtension] App Group UserDefaults is unavailable")
            return false
        }
        guard let ownerUserID = userDefaults.string(forKey: "active_user_id"),
              !ownerUserID.isEmpty else {
            NSLog("[NuancesShareExtension] active_user_id is missing; open Nuances once before sharing")
            return false
        }
        var items = readExistingItems(userDefaults, ownerUserID: ownerUserID)
        let alreadyQueued = items.contains { item in
            guard item["type"] as? String == "text",
                  let existingText = item["content"] as? String else {
                return false
            }
            return existingText == text
        }
        if alreadyQueued {
            NSLog("[NuancesShareExtension] skipped duplicate text already in queue")
            return true
        }
        items.append(["type": "text", "content": text])
        let finalItems = Array(items.suffix(maxQueuedItems))
        return writeItemsToSharedStorage(finalItems, ownerUserID: ownerUserID)
    }
    
    // MARK: - 儲存圖片路徑到 UserDefaults（累加至既有隊列）
    private func saveImagesToSharedStorage(_ imagePaths: [String]) -> Bool {
        guard let userDefaults = UserDefaults(suiteName: appGroupID) else {
            NSLog("[NuancesShareExtension] App Group UserDefaults is unavailable")
            return false
        }
        guard let ownerUserID = userDefaults.string(forKey: "active_user_id"),
              !ownerUserID.isEmpty else {
            NSLog("[NuancesShareExtension] active_user_id is missing; open Nuances once before sharing")
            return false
        }
        var items = readExistingItems(userDefaults, ownerUserID: ownerUserID)
        items.append(["type": "image", "images": imagePaths])
        let finalItems = Array(items.suffix(maxQueuedItems))
        return writeItemsToSharedStorage(finalItems, ownerUserID: ownerUserID)
    }
    
    // MARK: - 關閉 Extension
    private func closeExtension(success: Bool) {
        DispatchQueue.main.async {
            guard !self.didCloseExtension else { return }
            self.didCloseExtension = true
            NSLog("[NuancesShareExtension] closing extension, success: \(success)")
            self.extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
        }
    }

    private func currentUILanguage() -> String {
        guard let userDefaults = UserDefaults(suiteName: appGroupID) else { return "en" }
        return userDefaults.string(forKey: uiLanguageKey) ?? "en"
    }

    private func shareReceiptMessage() -> String {
        ShareReceiptCopy.message(for: currentUILanguage())
    }

    // MARK: - Native receipt notification
    private func playReceiptHaptics() {
        // Apple Pay style double tap. Two separate generators, each prepared, so the
        // second tap is not swallowed.
        let firstImpact = UIImpactFeedbackGenerator(style: .medium)
        firstImpact.prepare()
        firstImpact.impactOccurred()

        let secondImpact = UIImpactFeedbackGenerator(style: .medium)
        secondImpact.prepare()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) {
            secondImpact.impactOccurred()
        }
    }

    /// Haptics + receipt notification at once. Main queue only.
    private func postEarlyReceipt() {
        guard !didPostEarlyReceipt else { return }
        didPostEarlyReceipt = true
        earlyReceiptPostedAt = Date()
        playReceiptHaptics()
        scheduleNativeReceiptNotification(message: shareReceiptMessage(), acceptedCount: 0)
    }

    /// Closes the sheet once the second haptic tap (played at `hapticsAt`) is done.
    private func closeAfterHaptics(success: Bool, hapticsAt: Date) {
        let remaining = max(0, closeDelayAfterHaptics - Date().timeIntervalSince(hapticsAt))
        DispatchQueue.main.asyncAfter(deadline: .now() + remaining) {
            self.closeExtension(success: success)
        }
    }

    private func postNativeReceiptThenClose(success: Bool, acceptedCount: Int = 1, message: String? = nil) {
        DispatchQueue.main.async {
            guard !self.didCloseExtension else { return }
            guard success else {
                // Failure notice (replaces an early receipt in place): no success haptic.
                if let message = message {
                    self.scheduleNativeReceiptNotification(message: message, acceptedCount: 0)
                }
                self.closeExtension(success: false)
                return
            }

            // Already acknowledged at the start and nothing changed: just close.
            if self.didPostEarlyReceipt && (message == nil || message == self.shareReceiptMessage()) {
                self.closeAfterHaptics(success: true, hapticsAt: self.earlyReceiptPostedAt ?? Date())
                return
            }

            self.scheduleNativeReceiptNotification(
                message: message ?? self.shareReceiptMessage(),
                acceptedCount: acceptedCount
            )
            // Haptics: already played at the start for photos; otherwise now.
            if !self.didPostEarlyReceipt {
                self.playReceiptHaptics()
                self.closeAfterHaptics(success: true, hapticsAt: Date())
            } else {
                self.closeAfterHaptics(success: true, hapticsAt: self.earlyReceiptPostedAt ?? Date())
            }
        }
    }

    /// Keeps the process running, even after the sheet has closed, until `work`
    /// calls its completion (or 5s pass). Before 1.3.7 the sheet closed on a
    /// blind 150ms timer and iOS could suspend the extension with the receipt
    /// still in flight; since then the sheet waited for the daemon instead
    /// (up to 1s on a cold start), which made sharing feel slow. This keeps
    /// both: the sheet closes right away and the receipt still gets delivered.
    private func keepAliveUntilDone(_ reason: String, _ work: (@escaping () -> Void) -> Void) {
        let done = DispatchSemaphore(value: 0)
        ProcessInfo.processInfo.performExpiringActivity(withReason: reason) { expired in
            if expired {
                done.signal()
                return
            }
            _ = done.wait(timeout: .now() + 5)
        }
        let lock = NSLock()
        var finished = false
        work {
            lock.lock()
            defer { lock.unlock() }
            guard !finished else { return }
            finished = true
            done.signal()
        }
    }

    /// Calls `body` on the main queue with the cached authorization status,
    /// fetching it once if needed. Must be called on the main queue.
    private func withNotificationAuthorization(_ body: @escaping (UNAuthorizationStatus) -> Void) {
        if let status = notificationAuthorizationStatus {
            body(status)
            return
        }
        notificationAuthorizationWaiters.append(body)
        guard notificationAuthorizationWaiters.count == 1 else { return }
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            DispatchQueue.main.async {
                let status = settings.authorizationStatus
                NSLog("[NuancesShareExtension] notification authorization status: \(status.rawValue)")
                self.notificationAuthorizationStatus = status
                let waiters = self.notificationAuthorizationWaiters
                self.notificationAuthorizationWaiters = []
                waiters.forEach { $0(status) }
            }
        }
    }

    /// Must be called on the main queue. Delivery is best-effort and outlives
    /// the sheet: the process stays up until the request was accepted or skipped.
    private func scheduleNativeReceiptNotification(message: String, acceptedCount: Int) {
        keepAliveUntilDone("Nuances share receipt") { completion in
            self.addReceiptNotification(message: message, acceptedCount: acceptedCount, completion: completion)
        }
    }

    private func addReceiptNotification(message: String, acceptedCount: Int, completion: @escaping () -> Void) {
        let center = UNUserNotificationCenter.current()
        let schedule: () -> Void = {
            let content = UNMutableNotificationContent()
            content.title = "Nuances"
            content.body = message
            content.sound = nil
            content.userInfo = [
                "kind": "nuances-share-receipt",
                "cacheCount": acceptedCount,
                "target": "cache"
            ]
            // nil trigger = deliver now. The old 1s interval trigger made
            // the receipt banner visibly trail the haptic.
            let request = UNNotificationRequest(
                identifier: self.receiptNotificationID,
                content: content,
                trigger: nil
            )
            center.add(request) { error in
                if let error = error {
                    NSLog("[NuancesShareExtension] notification failed: \(error.localizedDescription)")
                }
                completion()
            }
        }

        withNotificationAuthorization { status in
            switch status {
            case .authorized, .provisional, .ephemeral:
                schedule()
            case .notDetermined:
                center.requestAuthorization(options: [.alert, .sound, .provisional]) { granted, error in
                    if let error = error {
                        NSLog("[NuancesShareExtension] notification authorization failed: \(error.localizedDescription)")
                    }
                    NSLog("[NuancesShareExtension] notification authorization requested, granted: \(granted)")
                    DispatchQueue.main.async {
                        self.notificationAuthorizationStatus = granted ? .provisional : .denied
                    }
                    if granted {
                        schedule()
                    } else {
                        completion()
                    }
                }
            default:
                completion()
            }
        }
    }

    private func scheduleCloseFallback(after seconds: TimeInterval, success: Bool = true) {
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { [weak self] in
            guard let self = self, !self.didCloseExtension else { return }
            self.closeExtension(success: success)
        }
    }
}
