import unittest

from server import minima
from requirements import index_requirements
from study import parse, detail


class FinderTests(unittest.TestCase):
    def test_no_certificate(self):
        for text,expected in [
            ("Having a language certificate is not a compulsory requirement. Interview required.",True),
            ("A language certificate is recommended but not mandatory.",True),
            ("No language certificate is required if you studied in English.",False),
            ("For native speakers a language certificate is not required.",False),
            ("English B2.",False),("",False),
            ("No certificates of local language exams are accepted!",False)
        ]:
            row={"sections":[{"title":"Minimum requirements","text":text}]}
            index_requirements(row)
            self.assertEqual(bool(row["no_certificate_evidence"]),expected,text)

    def test_profile(self):
        record = {"sections":[{"title":"Minimum requirements","text":
                  "NO Duolingo tests are accepted! Pearson Academic (PTE) min. 50. "
                  "ECL B2. Weighted average of at least 75%."}]}
        index_requirements(record)
        self.assertNotIn("Duolingo English Test",record["exams"])
        self.assertEqual(record["exams"]["PTE Academic"]["score"],"50")
        self.assertEqual(record["exams"]["ECL"]["score"],"B2")
        self.assertEqual(record["average_pct"],75)

    def test_rejection_and_language_average(self):
        record = {"sections":[{"title":"Entry requirements","text":
                  "Duolingo tests are NOT accepted. Listening and speaking overall average of at least 65%."}]}
        index_requirements(record)
        self.assertFalse(record["exams"])
        self.assertNotIn("average_pct",record)

    def test_numeric_requirements(self):
        record = {"sections": [{"title":"Minimum requirements", "text":
                  "IELTS Academic: minimum overall score 6.5 or TOEFL iBT: minimum score of 85"}]}
        minima(record)
        self.assertEqual(record["min_ielts"], "6.5")
        self.assertEqual(record["min_toefl_ibt"], "85")

    def test_ambiguous_requirements(self):
        for sample in ["IELTS, B2", "minimum IELTS 5-7", "TOEFL PBT minimum 530",
                       "IELTS min 6 or IELTS min 5 for exchange students",
                       "IELTS minimum 10", "TOEFL iBT min 46–59"]:
            record = {"sections":[{"title":"Minimum requirements","text":sample}]}
            minima(record)
            self.assertEqual(set(record), {"sections"},sample)

    def test_index(self):
        source = """<article><a href="https://studyfinder.tpf.hu/programmes/1/test">A &amp; B</a>
        <p>Example University</p><dl><dt>Location</dt><dd>Example City</dd></dl>
        <li class="badge badge-test">Test</li></article>"""
        row, = parse(source)
        self.assertEqual(row["program_name"], "A & B")
        self.assertEqual(row["city"], "Example City")
        self.assertEqual(row["badges"], ["Test"])

    def test_sections(self):
        page = """<h2>Programme overview</h2><dl><dt>Institution</dt><dd>Example</dd>
        <dt>Study field</dt><dd>Arts</dd></dl><h3>Contacts</h3>
        <a href="mailto:test@example.org">Email</a></main>Footer"""
        record = detail(page)
        self.assertEqual(record["field"], "Arts")
        self.assertEqual(record["sections"][1]["links"], [["Email","mailto:test@example.org"]])
        self.assertNotIn("Footer",record["sections"][1]["text"])
        self.assertEqual(detail("Error"), {})


if __name__ == "__main__":
    unittest.main()
