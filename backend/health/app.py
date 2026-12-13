from prooftrail.http import api_handler, response


@api_handler
def handler(event, context):
    return response(200, {'service': 'ProofTrail', 'status': 'ok', 'region': 'ap-southeast-2'})
