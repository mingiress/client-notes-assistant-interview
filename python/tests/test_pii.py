from src.guardrails.pii import PiiMatch, detect_and_mask


def test_masks_a_tax_file_number():
    result = detect_and_mask("Client TFN 123456782 recorded.")
    assert result.text == "Client TFN [TFN_1] recorded."
    assert result.found == [PiiMatch("TFN", "[TFN_1]")]


def test_masks_a_medicare_number():
    assert detect_and_mask("Medicare card 2123456701 sighted.").text == "Medicare card [MEDICARE_1] sighted."


def test_reuses_the_placeholder_for_a_repeated_value():
    assert detect_and_mask("123456782 and again 123456782").text == "[TFN_1] and again [TFN_1]"


def test_leaves_ordinary_text_alone():
    text = "Balance $612,000 at 30 June 2025, review booked for 9 September 2026."
    result = detect_and_mask(text)
    assert result.text == text
    assert result.found == []
