import SwiftUI

private let forest = Color(red: 0.05, green: 0.25, blue: 0.21)
private let mint = Color(red: 0.66, green: 0.93, blue: 0.78)
private let accent = Color(
  uiColor: UIColor { style in
    style.userInterfaceStyle == .dark
      ? UIColor(red: 0.45, green: 0.85, blue: 0.68, alpha: 1)
      : UIColor(red: 0.04, green: 0.39, blue: 0.28, alpha: 1)
  })
private let paper = Color(uiColor: .secondarySystemGroupedBackground)
private let pageColor = Color(uiColor: .systemGroupedBackground)
private let support = URL(string: "https://mandatecivic.org/support.html")!

@main
struct MandateCivic: App {
  var body: some Scene {
    WindowGroup {
      if let records = try? Records.load() {
        Root(records: records)
      } else {
        ContentUnavailableView {
          Label("Archive unavailable", systemImage: "books.vertical")
        } actions: {
          Link("Get help", destination: support)
        }
      }
    }
  }
}

struct Root: View {
  @StateObject private var library: Library
  @State private var tab = 0
  init(records: Records) {
    _library = StateObject(wrappedValue: Library(records: records))
    #if DEBUG
      if let preview = ProcessInfo.processInfo.environment["REVIEW_TAB"], let index = Int(preview) {
        _tab = State(initialValue: index)
      }
    #endif
  }
  var body: some View {
    TabView(selection: $tab) {
      NavigationStack { StudyHome() }
        .tabItem { Label("Studies", systemImage: "books.vertical") }.tag(0)
      NavigationStack { VotingRecords() }
        .tabItem { Label("Votes", systemImage: "checkmark.seal") }.tag(1)
      NavigationStack { Saved() }
        .tabItem { Label("Saved", systemImage: "bookmark") }.tag(2)
      NavigationStack { About() }
        .tabItem { Label("About", systemImage: "info.circle") }.tag(3)
    }.environmentObject(library).tint(accent).task { await library.refresh() }
  }
}

struct Mark: Shape {
  func path(in r: CGRect) -> Path {
    var p = Path()
    for coordinates in [
      [(0, 28), (9, 2), (16, 2), (7, 28)], [(11, 28), (20, 2), (27, 2), (18, 28)],
      [(22, 28), (29, 8), (36, 28)],
    ] {
      p.addLines(
        coordinates.map {
          CGPoint(x: CGFloat($0.0) * r.width / 36, y: CGFloat($0.1) * r.height / 30)
        })
      p.closeSubpath()
    }
    return p
  }
}

struct StudyHome: View {
  @EnvironmentObject private var library: Library
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 19) {
        HStack(spacing: 9) {
          Mark().fill(accent).frame(width: 33, height: 28)
          Text("Mandate Civic").font(.title2.bold())
          Spacer()
          ShareLink(item: URL(string: "https://mandatecivic.org/#studies/chinatown")!)
            .labelStyle(.iconOnly).padding(6)
        }
        VStack(alignment: .leading, spacing: 15) {
          HStack {
            Text("BOSTON   /   PUBLIC MONEY").tracking(1.25)
            Spacer()
            Image(systemName: "building.columns")
          }.font(.caption.weight(.bold)).foregroundStyle(mint)
          Text(library.edition.title)
            .font(.system(.largeTitle, design: .serif, weight: .semibold))
            .fixedSize(horizontal: false, vertical: true)
          Text(library.edition.summary).font(.subheadline).lineSpacing(3)
          Divider().overlay(.white.opacity(0.3))
          HStack {
            Text("@realJimJin").bold()
            Spacer()
            Text(library.status)
          }.font(.footnote).foregroundStyle(mint)
        }.padding(22).foregroundStyle(.white).background(
          forest, in: RoundedRectangle(cornerRadius: 22))
        HStack {
          Text("Follow the evidence").font(.title3.bold())
          Spacer()
          Text("\(library.finished.count) of 5").font(.subheadline.monospacedDigit())
            .foregroundStyle(.secondary)
        }
        VStack(spacing: 0) {
          ForEach(library.edition.chapters.indices, id: \.self) { index in
            if index > 0 { Divider() }
            ChapterRow(index: index)
          }
        }.padding(.horizontal, 16).background(paper, in: RoundedRectangle(cornerRadius: 18))
        Link(destination: URL(string: "https://mandatecivic.org/#studies")!) {
          Label("Browse the public study library", systemImage: "arrow.up.right.square")
        }.font(.headline)
        Text(
          "Open the community library in your browser to follow authors, fork studies and publish research."
        ).font(.footnote).foregroundStyle(.secondary)
      }.padding(.horizontal, 18).padding(.vertical, 12)
    }.background(pageColor).navigationBarTitleDisplayMode(.inline).toolbar(
      .hidden, for: .navigationBar
    )
    .refreshable { await library.refresh() }
  }
}

struct ChapterRow: View {
  @EnvironmentObject private var library: Library
  let index: Int
  var body: some View {
    let chapter = library.edition.chapters[index]
    NavigationLink {
      Reader(index: index)
    } label: {
      HStack(spacing: 13) {
        ZStack {
          Circle().fill(accent.opacity(0.11))
          if library.finished.contains(chapter.id) {
            Image(systemName: "checkmark").accessibilityLabel("Completed")
          } else {
            Text("0\(index+1)").font(.footnote.bold().monospacedDigit())
          }
        }.frame(width: 35, height: 35).foregroundStyle(accent)
        VStack(alignment: .leading, spacing: 3) {
          Text(chapter.title).font(.headline)
          Text(library.archive.prompts[index].date).font(.caption).foregroundStyle(.secondary)
        }
        Spacer()
        Image(systemName: "chevron.right").font(.footnote).foregroundStyle(.secondary)
      }.multilineTextAlignment(.leading).padding(.vertical, 12).contentShape(Rectangle())
    }.buttonStyle(.plain)
  }
}

struct Bookmark: View {
  @EnvironmentObject private var library: Library
  let id: String
  var body: some View {
    let saved = library.saved.contains(id)
    Button {
      library.bookmark(id)
    } label: {
      Label(
        saved ? "Remove bookmark" : "Save bookmark",
        systemImage: saved ? "bookmark.fill" : "bookmark")
    }.labelStyle(.iconOnly)
  }
}

struct Reader: View {
  @EnvironmentObject private var library: Library
  @State var index: Int
  @State private var answer: Int?
  @AppStorage("script") private var script = 0
  @ViewBuilder private func lessonBlock(_ exercise: Lesson, chapter: Chapter) -> some View {
    Picker("Reading notes", selection: $script) {
      Text("English").tag(0)
      Text("简体中文").tag(1)
      Text("繁體中文").tag(2)
    }.pickerStyle(.segmented)
    if script != 0 {
      Text(script == 1 ? exercise.zh : exercise.tw).lineSpacing(5)
      Text("AI translation of the archive · Check the original sources.").font(.caption)
        .foregroundStyle(.secondary)
    }
    Text(exercise.question).font(.title3.bold())
    ForEach(exercise.choices.indices, id: \.self) { n in
      Button {
        answer = n
        if n == exercise.answer { library.complete(chapter.id) }
      } label: {
        HStack {
          Image(
            systemName: answer == n
              ? (n == exercise.answer ? "checkmark.circle.fill" : "xmark.circle") : "circle")
          Text(exercise.choices[n]).multilineTextAlignment(.leading)
          Spacer()
        }.padding(14).background(paper, in: RoundedRectangle(cornerRadius: 14))
      }
    }
    if let answer {
      Text(answer == exercise.answer ? "Correct" : "Try again").font(.headline)
      Text(exercise.why).lineSpacing(3)
    }
  }
  var body: some View {
    let chapter = library.edition.chapters[index]
    let exercise = library.archive.prompts[index]
    ScrollViewReader { scroll in
      ScrollView {
        VStack(alignment: .leading, spacing: 18) {
          ProgressView(value: Double(index + 1), total: 5).id("start")
          Text(chapter.title).font(.system(.largeTitle, design: .serif, weight: .semibold))
          Text(chapter.body).lineSpacing(5).textSelection(.enabled)
          Text("Check the records").font(.headline)
          ForEach(chapter.sources.indices, id: \.self) { n in
            let source = chapter.sources[n]
            if source.safe {
              Link(destination: source.url) {
                Label(source.name, systemImage: "arrow.up.right.square").multilineTextAlignment(
                  .leading)
              }
            }
          }
          Divider()
          Text("From the original lesson").font(.headline)
          lessonBlock(exercise, chapter: chapter)
          HStack {
            if index > 0 { Button("Previous") { index -= 1 } }
            Spacer()
            if index < 4 {
              Button("Next chapter") { index += 1 }.buttonStyle(.borderedProminent)
            } else {
              ShareLink(item: chapter.link) {
                Label("Share chapter", systemImage: "square.and.arrow.up")
              }
            }
          }.padding(.vertical, 12)
        }.padding(20)
      }.onChange(of: index) { _, _ in
        answer = nil
        scroll.scrollTo("start", anchor: .top)
      }
    }.background(pageColor).navigationTitle("Chapter \(index+1) of 5")
      .navigationBarTitleDisplayMode(.inline)
      .toolbar {
        Bookmark(id: chapter.id)
        ShareLink(item: chapter.link).labelStyle(.iconOnly)
      }
  }
}

struct VotingRecords: View {
  @EnvironmentObject private var library: Library
  @State private var search = ""
  @State private var representative = ""
  var body: some View {
    let filtered = library.archive.rolls.filter { $0.matches(search) }
    List {
      Section {
        Picker("Representative", selection: $representative) {
          Text("All districts").tag("")
          ForEach(library.archive.members.sorted { $0.district < $1.district }) { m in
            Text("\(m.district) · \(m.name)").tag(m.id)
          }
        }
        Text(
          "Every fifth U.S. House roll from 5 to 515 in 2024. This historical sample covers nine Massachusetts districts."
        ).font(.footnote).foregroundStyle(.secondary)
      }
      Section("\(filtered.count) of 103 votes") {
        ForEach(filtered) { roll in RollRow(roll: roll, member: representative) }
        if filtered.isEmpty { ContentUnavailableView.search(text: search) }
      }
    }.navigationTitle("House votes").searchable(
      text: $search, prompt: "Bill, subject or roll number")
  }
}

struct RollRow: View {
  let roll: Roll
  var member = ""
  var body: some View {
    NavigationLink {
      VoteDetail(roll: roll)
    } label: {
      VStack(alignment: .leading, spacing: 7) {
        HStack {
          Text("ROLL \(roll.n)   /   \(roll.bill)").fontWeight(.bold).foregroundStyle(accent)
          Spacer()
          Text(roll.date).foregroundStyle(.secondary)
        }.font(.caption)
        Text(roll.title).font(.headline)
        Text(
          member.isEmpty ? roll.result : "Recorded vote · \(roll.votes[member] ?? "Unavailable")"
        ).font(.subheadline).foregroundStyle(.secondary)
      }.padding(.vertical, 6)
    }
  }
}

struct VoteDetail: View {
  @EnvironmentObject private var library: Library
  let roll: Roll
  var body: some View {
    List {
      Section {
        Text(roll.title).font(.system(.title2, design: .serif, weight: .semibold))
        Text(roll.question)
        LabeledContent(roll.date, value: roll.result)
        Link("Open the Clerk’s roll call", destination: roll.url)
      } header: {
        Text(roll.bill)
      }
      Section("Massachusetts · Recorded votes") {
        ForEach(library.archive.members.sorted { $0.district < $1.district }) { member in
          LabeledContent {
            Text(roll.votes[member.id] ?? "Unavailable").fontWeight(.medium)
          } label: {
            Text(member.name)
            Text("\(member.district) · \(member.party)").font(.caption)
          }
        }
      }
    }.navigationTitle("Roll \(roll.n)").navigationBarTitleDisplayMode(.inline)
      .toolbar {
        Bookmark(id: roll.key)
        ShareLink(item: roll.url).labelStyle(.iconOnly)
      }
  }
}

struct Saved: View {
  @EnvironmentObject private var library: Library
  var body: some View {
    List {
      if library.saved.isEmpty {
        ContentUnavailableView(
          "Keep a reading list", systemImage: "bookmark",
          description: Text(
            "Open a chapter or vote and tap the bookmark to save it on this iPhone."))
      } else {
        let chapters = library.edition.chapters.indices.filter {
          library.saved.contains(library.edition.chapters[$0].id)
        }
        let rolls = library.archive.rolls.filter { library.saved.contains($0.key) }
        if !chapters.isEmpty {
          Section("Chapters") { ForEach(chapters, id: \.self) { i in ChapterRow(index: i) } }
        }
        if !rolls.isEmpty {
          Section("House votes") { ForEach(rolls) { r in RollRow(roll: r) } }
        }
      }
    }.navigationTitle("Saved")
  }
}

struct About: View {
  var body: some View {
    List {
      Section {
        Mark().fill(accent).frame(width: 48, height: 40)
        Text("Mandate Civic").font(.title.bold())
        Text(
          "Free, open-source civic education. We are independent and unaffiliated with any government agency."
        )
        Text(
          "Check the date and source for every claim. The pilot uses historical samples. Payments alone cannot establish which work was completed."
        )
      }
      Section("Research") {
        Link(
          "Methods and limitations",
          destination: URL(
            string: "https://github.com/realJimJin/mandate-civic/blob/main/METHODOLOGY.md")!)
        Link("U.S. House Clerk", destination: URL(string: "https://clerk.house.gov/Votes")!)
        Link(
          "Community studies on the web",
          destination: URL(string: "https://mandatecivic.org/#studies")!)
        Link(
          "Manage your web account",
          destination: URL(string: "https://mandatecivic.org/#studies/signin")!)
      }
      Section("Help") {
        Link("Support and corrections", destination: support)
        Link(
          "Privacy policy",
          destination: URL(string: "https://mandatecivic.org/support.html#privacy")!)
        Link(
          "Source code · Apache 2.0",
          destination: URL(string: "https://github.com/realJimJin/mandate-civic")!)
      }
    }.navigationTitle("About")
  }
}
