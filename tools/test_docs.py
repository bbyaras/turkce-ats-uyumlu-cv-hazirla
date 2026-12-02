"""docs/ats-rehberi.md, web arayüzündeki rehber sayfasını besler (src/data/guide.ts); yapısı bozulmamalı."""
import re
import unittest
from pathlib import Path

DOC = (Path(__file__).resolve().parent.parent / "docs" / "ats-rehberi.md").read_text(encoding="utf-8")


def block(heading: str) -> list[str]:
    lines = DOC.splitlines()
    start = lines.index(heading)
    end = next((i for i in range(start + 1, len(lines)) if re.match(r"#{1,3} ", lines[i])), len(lines))
    return lines[start + 1:end]


class GuideStructureTest(unittest.TestCase):
    def test_headings_exist(self):
        for h in ("## ATS nasıl çalışır?", "## Yapılması gerekenler", "## Kaçınılması gerekenler",
                  "## Anahtar kelime stratejisi", "### Yankı tuzakları", "## Türkçe CV notları",
                  "## Türkiye'ye özgü notlar"):
            self.assertIn(h, DOC.splitlines(), h)

    def test_leads(self):
        steps = [l for l in block("## ATS nasıl çalışır?") if re.match(r"\d+\. ", l)]
        self.assertEqual(len(steps), 3)
        todo = [l for l in block("## Yapılması gerekenler") if l.startswith("- ")]
        notes = [l for l in block("## Türkiye'ye özgü notlar") if l.startswith("- ")]
        for line in steps + todo + notes:
            self.assertRegex(line, r"^(\d+\. |- )\*\*[^*]+:\*\*  ?\S", line)


if __name__ == "__main__":
    unittest.main()
