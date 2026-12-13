import re


def parse_test_results(log: str, build_succeeded: bool) -> dict[str, int | str]:
    passed_patterns = [r'(\d+)\s+passed\b', r'Tests:\s*(?:\d+\s+failed,\s*)?(\d+)\s+passed\b', r'OK\s*\((\d+)\s+tests?\)']
    failed_patterns = [r'(\d+)\s+failed\b', r'Tests:\s*(\d+)\s+failed\b', r'(\d+)\s+errors?\b']

    def last(patterns: list[str]) -> int:
        for pattern in patterns:
            matches = re.findall(pattern, log, flags=re.IGNORECASE)
            if matches:
                return int(matches[-1])
        return 0

    passed = last(passed_patterns)
    failed = last(failed_patterns)
    totals = re.findall(r'Tests:\s*(?:.*?)(\d+)\s+total\b', log, flags=re.IGNORECASE)
    total = int(totals[-1]) if totals else passed + failed
    return {
        'testStatus': 'PASSED' if build_succeeded else 'FAILED',
        'testsPassed': passed,
        'testsFailed': failed if failed else (0 if build_succeeded else max(total - passed, 0)),
        'testsTotal': max(total, passed + failed),
    }
