from prooftrail.captcha import issue_challenge
from prooftrail.http import api_handler, response
from prooftrail.secrets import secure_parameter


@api_handler
def handler(event, context):
    challenge = issue_challenge(secure_parameter('CAPTCHA_HMAC_PARAMETER'))
    return response(200, challenge.to_dict())
