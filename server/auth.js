import httpAuth from 'http-auth';
import criton from 'criton';

const isGreaterThanBorder = (border) => (time) => time > border;
const MAX_FAILURES = 20;
const FAILURE_WINDOW = 15 * 60 * 1000;
const TOO_MANY_REQUESTS = 429;

export default (config, options = {}) => {
    const {
        maxFailures = MAX_FAILURES,
        windowMs = FAILURE_WINDOW,
        now = Date.now,
    } = options;
    
    const failures = createFailures({
        maxFailures,
        windowMs,
        now,
    });
    
    const auth = httpAuth.basic({
        realm: 'Cloud Commander',
    }, (username, password, callback) => {
        _check(config, failures, username, password, callback);
    });
    
    return (req, res, next) => _middle(config, auth, failures, req, res, next);
};

function createFailures({maxFailures, windowMs, now}) {
    let times = [];
    
    const prune = () => {
        const border = now() - windowMs;
        times = times.filter(isGreaterThanBorder(border));
    };
    
    return {
        add: () => {
            prune();
            times.push(now());
        },
        retryAfter: () => {
            prune();
            
            if (times.length < maxFailures)
                return 0;
            
            return Math.max(1, Math.ceil((times[0] + windowMs - now()) / 1000));
        },
    };
}

function _middle(config, authentication, failures, req, res, next) {
    const is = config('auth');
    
    if (!is)
        return next();
    
    const retryAfter = failures.retryAfter();
    
    if (retryAfter)
        return tooManyRequests(res, retryAfter);
    
    const success = () => next();
    
    return authentication.check(success)(req, res);
}

function tooManyRequests(res, retryAfter) {
    res.statusCode = TOO_MANY_REQUESTS;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Retry-After', retryAfter);
    res.end('Too Many Requests');
}

function _check(config, failures, username, password, callback) {
    const BAD_CREDENTIALS = false;
    const name = config('username');
    const pass = config('password');
    const algo = config('algo');
    
    const reject = () => {
        failures.add();
        callback(BAD_CREDENTIALS);
    };
    
    if (!password)
        return reject();
    
    const sameName = username === name;
    const samePass = pass === criton(password, algo);
    
    if (sameName && samePass)
        return callback(true);
    
    reject();
}
