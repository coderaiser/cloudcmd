const BAD_REQUEST = 400;

export default (request, response, next) => {
    const {writeHead} = response;
    
    response.writeHead = (...args) => {
        if (response.statusCode >= BAD_REQUEST || args[0] >= BAD_REQUEST) {
            response.setHeader('Content-Type', 'text/plain; charset=utf-8');
            response.setHeader('X-Content-Type-Options', 'nosniff');
        }
        
        return writeHead.apply(response, args);
    };
    
    next();
};
