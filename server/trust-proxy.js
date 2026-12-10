const DISABLED = false;

// X-Forwarded-For is client-controlled unless a proxy you run overwrites it.
// Trusting it by default lets anyone pick their own rate-limit key, so it is
// opt-in: CLOUDCMD_TRUST_PROXY=<hops | loopback | cidr list>.
export const getTrustProxy = (env) => {
    const value = (env.CLOUDCMD_TRUST_PROXY || '').trim();
    
    if (!value || value === 'false')
        return DISABLED;
    
    if (value === 'true')
        return 1;
    
    if (/^\d+$/.test(value))
        return Number(value) || DISABLED;
    
    return value;
};
