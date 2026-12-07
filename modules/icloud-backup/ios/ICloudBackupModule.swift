import ExpoModulesCore
import Foundation

/**
 * Gradely Reviewer backups in the person's iCloud Drive.
 *
 * It knows nothing about backups beyond their being files. It copies a file
 * into the app's iCloud container (Documents/Gradely Reviewer Backups, which the Files
 * app shows under iCloud Drive), lists what is there, removes a file, and
 * copies one back out for a restore — downloading it first when iCloud has
 * only a placeholder on this phone. Which files to send, and how many to keep,
 * is decided in JavaScript (`src/features/backup/actions.ts`).
 *
 * iOS does the uploading: a file copied into the container is sent to iCloud
 * when the phone has a connection. Every call runs off the main thread, since
 * finding the container can take a moment.
 */
public class ICloudBackupModule: Module {
  private let queue = DispatchQueue(label: "ph.gradely.reviewer.icloudbackup", qos: .utility)
  private static let folderName = "Gradely Reviewer Backups"
  private static let fileExtension = "reviewer"
  /** How long a restore waits for iCloud to download a file. */
  private static let downloadTimeout: TimeInterval = 120

  public func definition() -> ModuleDefinition {
    Name("ICloudBackup")

    AsyncFunction("isAvailable") { (container: String, promise: Promise) in
      self.queue.async { promise.resolve(self.folder(container) != nil) }
    }

    AsyncFunction("save") { (container: String, sourceUri: String, name: String, promise: Promise) in
      self.queue.async {
        do {
          let dir = try self.requireFolder(container)
          try self.copy(from: ICloudBackupModule.fileURL(sourceUri), to: dir.appendingPathComponent(name))
          promise.resolve(nil)
        } catch {
          promise.reject("ERR_ICLOUD_SAVE", error.localizedDescription)
        }
      }
    }

    AsyncFunction("list") { (container: String, promise: Promise) in
      self.queue.async {
        do {
          promise.resolve(try self.list(try self.requireFolder(container)))
        } catch {
          promise.reject("ERR_ICLOUD_LIST", error.localizedDescription)
        }
      }
    }

    AsyncFunction("remove") { (container: String, name: String, promise: Promise) in
      self.queue.async {
        do {
          try self.remove(name, in: try self.requireFolder(container))
          promise.resolve(nil)
        } catch {
          promise.reject("ERR_ICLOUD_REMOVE", error.localizedDescription)
        }
      }
    }

    AsyncFunction("copyOut") { (container: String, name: String, destUri: String, promise: Promise) in
      self.queue.async {
        do {
          let source = try self.requireFolder(container).appendingPathComponent(name)
          try self.download(source)
          try self.copy(from: source, to: ICloudBackupModule.fileURL(destUri))
          promise.resolve(nil)
        } catch {
          promise.reject("ERR_ICLOUD_COPY", error.localizedDescription)
        }
      }
    }
  }

  // MARK: - The folder

  /** Documents/Gradely Reviewer Backups in the container, made if missing. Nil when iCloud Drive is off or signed out. */
  private func folder(_ container: String) -> URL? {
    guard FileManager.default.ubiquityIdentityToken != nil,
          let root = FileManager.default.url(forUbiquityContainerIdentifier: container) else {
      return nil
    }
    let dir = root
      .appendingPathComponent("Documents", isDirectory: true)
      .appendingPathComponent(ICloudBackupModule.folderName, isDirectory: true)
    do {
      try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    } catch {
      return nil
    }
    return dir
  }

  private func requireFolder(_ container: String) throws -> URL {
    guard let dir = folder(container) else {
      throw ICloudBackupError.unavailable
    }
    return dir
  }

  // MARK: - Files

  private func list(_ dir: URL) throws -> [[String: Any]] {
    let keys: [URLResourceKey] = [
      .fileSizeKey,
      .contentModificationDateKey,
      .ubiquitousItemIsUploadedKey,
      .ubiquitousItemDownloadingStatusKey,
    ]
    // Hidden files are included on purpose: before iOS 17 a file iCloud has not
    // downloaded yet shows up as a hidden ".name.icloud" placeholder.
    let entries = try FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: keys, options: [])
    var seen = Set<String>()
    var files: [[String: Any]] = []
    for url in entries {
      let name = ICloudBackupModule.realName(url.lastPathComponent)
      guard name.hasSuffix(".\(ICloudBackupModule.fileExtension)"), !seen.contains(name) else { continue }
      seen.insert(name)
      let values = try? url.resourceValues(forKeys: Set(keys))
      files.append([
        "name": name,
        "size": values?.fileSize ?? 0,
        "modifiedMs": (values?.contentModificationDate?.timeIntervalSince1970 ?? 0) * 1000,
        "uploaded": values?.ubiquitousItemIsUploaded ?? false,
        "downloaded": values?.ubiquitousItemDownloadingStatus == .current,
      ])
    }
    return files
  }

  private func remove(_ name: String, in dir: URL) throws {
    let target = dir.appendingPathComponent(name)
    let placeholder = dir.appendingPathComponent(".\(name).icloud")
    let url = FileManager.default.fileExists(atPath: target.path) ? target : placeholder
    guard FileManager.default.fileExists(atPath: url.path) else { return }
    try coordinate(writing: url, options: .forDeleting) { url in
      try FileManager.default.removeItem(at: url)
    }
  }

  /** Waits for iCloud to bring the file down to this phone, when it is only a placeholder. */
  private func download(_ url: URL) throws {
    var probe = url
    probe.removeAllCachedResourceValues()
    let status = try? probe.resourceValues(forKeys: [.ubiquitousItemDownloadingStatusKey]).ubiquitousItemDownloadingStatus
    if status == nil || status == .current { return }
    try FileManager.default.startDownloadingUbiquitousItem(at: url)
    let deadline = Date().addingTimeInterval(ICloudBackupModule.downloadTimeout)
    while Date() < deadline {
      Thread.sleep(forTimeInterval: 0.5)
      probe.removeAllCachedResourceValues()
      if (try? probe.resourceValues(forKeys: [.ubiquitousItemDownloadingStatusKey]))?.ubiquitousItemDownloadingStatus == .current {
        return
      }
    }
    throw ICloudBackupError.downloadTimedOut
  }

  private func copy(from source: URL, to dest: URL) throws {
    try coordinate(writing: dest, options: .forReplacing) { url in
      if FileManager.default.fileExists(atPath: url.path) {
        try FileManager.default.removeItem(at: url)
      }
      try FileManager.default.copyItem(at: source, to: url)
    }
  }

  /** Coordinated, so iCloud's own syncing never sees a half-written file. */
  private func coordinate(writing url: URL, options: NSFileCoordinator.WritingOptions, _ work: (URL) throws -> Void) throws {
    var coordinationError: NSError?
    var workError: Error?
    NSFileCoordinator(filePresenter: nil).coordinate(writingItemAt: url, options: options, error: &coordinationError) { url in
      do {
        try work(url)
      } catch {
        workError = error
      }
    }
    if let error = coordinationError ?? workError {
      throw error
    }
  }

  // MARK: - Helpers

  private static func fileURL(_ uri: String) -> URL {
    if let url = URL(string: uri), url.isFileURL {
      return url
    }
    return URL(fileURLWithPath: uri)
  }

  /** ".gradely-reviewer-backup-2026-12-07-09-30-00.reviewer.icloud" → "gradely-reviewer-backup-2026-12-07-09-30-00.reviewer". */
  private static func realName(_ name: String) -> String {
    guard name.hasPrefix("."), name.hasSuffix(".icloud") else { return name }
    return String(name.dropFirst().dropLast(".icloud".count))
  }
}

enum ICloudBackupError: LocalizedError {
  case unavailable
  case downloadTimedOut

  var errorDescription: String? {
    switch self {
    case .unavailable:
      return "iCloud Drive is off on this iPhone. Turn it on in Settings, under your name, then iCloud."
    case .downloadTimedOut:
      return "iCloud did not finish downloading the backup. Check your connection and try again."
    }
  }
}
