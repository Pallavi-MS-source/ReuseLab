
var express = require('express');
var mysql = require('mysql2');
var bodyParser = require('body-parser');
var bcrypt = require('bcryptjs');
var session = require('express-session');

var app = express();

// -------------------- MIDDLEWARE --------------------

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.json());

if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
}

app.use(session({
    secret: process.env.SESSION_SECRET || 'local-development-secret-change-this',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production'
    }
}));

// -------------------- DATABASE CONNECTION --------------------

var con = mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'reuse',
    port: Number(process.env.DB_PORT) || 3306
});

// -------------------- LOGIN CHECKS --------------------

function requireLogin(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            message: 'Please login first.'
        });
    }
    next();
}

function requireAdmin(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            message: 'Please login first.'
        });
    }

    if (req.session.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Admin access only.'
        });
    }

    next();
}

// -------------------- MAIN PAGES --------------------

app.get('/', function(req, res) {
    res.sendFile(__dirname + '/index.html');
});

app.get('/api/me', function(req, res) {
    res.json({
        loggedIn: !!req.session.user,
        user: req.session.user || null
    });
});

// -------------------- STUDENT REGISTRATION --------------------

app.post('/register', function(req, res) {
    var name = (req.body.name || '').trim();
    var email = (req.body.email || '').trim().toLowerCase();
    var password = req.body.password || '';

    if (!/^[A-Za-z ]+$/.test(name)) {
        return res.status(400).json({
            success: false,
            message: 'Name must contain letters and spaces only.'
        });
    }

    if (!email || password.length < 6) {
        return res.status(400).json({
            success: false,
            message: 'Enter a valid email and password (minimum 6 characters).'
        });
    }

    bcrypt.hash(password, 10, function(err, hash) {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Could not secure password.'
            });
        }

        con.query(
            "INSERT INTO users (name,email,password,role) VALUES (?,?,?,'student')",
            [name, email, hash],
            function(err, result) {
                if (err) {
                    return res.status(
                        err.code === 'ER_DUP_ENTRY' ? 409 : 500
                    ).json({
                        success: false,
                        message: err.code === 'ER_DUP_ENTRY'
                            ? 'Email already registered.'
                            : 'Registration failed.'
                    });
                }

                req.session.user = {
                    id: result.insertId,
                    name: name,
                    email: email,
                    role: 'student'
                };

                res.json({
                    success: true,
                    message: 'Registration successful!'
                });
            }
        );
    });
});

// -------------------- STUDENT LOGIN --------------------

app.post('/login', function(req, res) {
    var email = (req.body.email || '').trim().toLowerCase();
    var password = req.body.password || '';

    con.query(
        "SELECT * FROM users WHERE email=? AND role='student'",
        [email],
        function(err, rows) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Database error.'
                });
            }

            if (!rows.length) {
                return res.status(401).json({
                    success: false,
                    message: 'Student account not found.'
                });
            }

            bcrypt.compare(password, rows[0].password, function(e, ok) {
                if (e || !ok) {
                    return res.status(401).json({
                        success: false,
                        message: 'Invalid email or password.'
                    });
                }

                req.session.user = {
                    id: rows[0].user_id,
                    name: rows[0].name,
                    email: rows[0].email,
                    role: 'student'
                };

                res.json({
                    success: true,
                    message: 'Login successful.'
                });
            });
        }
    );
});

// -------------------- ADMIN LOGIN --------------------

app.post('/admin-login', function(req, res) {
    var email = (req.body.email || '').trim().toLowerCase();
    var password = req.body.password || '';

    con.query(
        "SELECT * FROM users WHERE email=? AND role='admin'",
        [email],
        function(err, rows) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Database error.'
                });
            }

            if (!rows.length) {
                return res.status(401).json({
                    success: false,
                    message: 'Admin account not found.'
                });
            }

            bcrypt.compare(password, rows[0].password, function(e, ok) {
                if (e || !ok) {
                    return res.status(401).json({
                        success: false,
                        message: 'Invalid admin credentials.'
                    });
                }

                req.session.user = {
                    id: rows[0].user_id,
                    name: rows[0].name,
                    email: rows[0].email,
                    role: 'admin'
                };

                res.json({
                    success: true,
                    message: 'Admin login successful.'
                });
            });
        }
    );
});

// -------------------- LOGOUT --------------------

app.post('/logout', function(req, res) {
    req.session.destroy(function(err) {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Could not logout.'
            });
        }

        res.clearCookie('connect.sid');
        res.json({ success: true });
    });
});

app.get('/logout', function(req, res) {
    req.session.destroy(function() {
        res.clearCookie('connect.sid');
        res.redirect('/index.html');
    });
});

// -------------------- COMPONENT INVENTORY --------------------

app.get('/api/components', function(req, res) {
    con.query(
        "SELECT c.*, (c.quantity-c.available_quantity) AS booked_quantity, CASE WHEN c.available_quantity>0 THEN 'Available' ELSE 'Fully Booked' END AS availability_status FROM components c ORDER BY c.name",
        function(err, rows) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Could not load components.'
                });
            }

            res.json(rows);
        }
    );
});

// -------------------- ADD COMPONENT (ADMIN) --------------------

app.post('/api/components', requireAdmin, function(req, res) {
    var name = (req.body.name || '').trim();
    var category = (req.body.category || '').trim();
    var qty = parseInt(req.body.quantity, 10);
    var specs = (req.body.specifications || '').trim();
    var source = (req.body.source_project || '').trim();
    var condition = (req.body.condition_status || 'Not Tested').trim();
    var notes = (req.body.test_notes || '').trim();

    if (!name || !category || !Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({
            success: false,
            message: 'Enter name, category and quantity of at least 1.'
        });
    }

    con.query(
        "INSERT INTO components (name,category,specifications,source_project,quantity,available_quantity,condition_status,test_notes) VALUES (?,?,?,?,?,?,?,?)",
        [name, category, specs, source, qty, qty, condition, notes],
        function(err, result) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Could not add component.'
                });
            }

            res.json({
                success: true,
                message: 'Component added successfully.',
                component_id: result.insertId
            });
        }
    );
});

// -------------------- STUDENT BOOKING REQUEST --------------------

app.post('/api/reservations', requireLogin, function(req, res) {
    if (req.session.user.role !== 'student') {
        return res.status(403).json({
            success: false,
            message: 'Only students can request components.'
        });
    }

    var id = parseInt(req.body.component_id, 10);
    var qty = parseInt(req.body.quantity, 10);
    var borrow = req.body.borrow_date;
    var due = req.body.return_date;

    if (!Number.isInteger(id) || !Number.isInteger(qty) ||
        qty < 1 || !borrow || !due || due < borrow) {
        return res.status(400).json({
            success: false,
            message: 'Enter a valid quantity, booking date and return date.'
        });
    }

    con.query(
        "SELECT available_quantity FROM components WHERE component_id=?",
        [id],
        function(err, rows) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Database error.'
                });
            }

            if (!rows.length) {
                return res.status(404).json({
                    success: false,
                    message: 'Component not found.'
                });
            }

            if (rows[0].available_quantity < qty) {
                return res.status(409).json({
                    success: false,
                    message: 'Not enough components currently available.'
                });
            }

            con.query(
                "INSERT INTO reservations (student_id,component_id,quantity,borrow_date,return_date,status) VALUES (?,?,?,?,?,'Pending')",
                [req.session.user.id, id, qty, borrow, due],
                function(e, result) {
                    if (e) {
                        return res.status(500).json({
                            success: false,
                            message: 'Could not save booking request.'
                        });
                    }

                    res.json({
                        success: true,
                        message: 'Booking request sent to Admin for approval.',
                        reservation_id: result.insertId
                    });
                }
            );
        }
    );
});

// -------------------- STUDENT BOOKING HISTORY --------------------

app.get('/api/reservations', requireLogin, function(req, res) {
    var sql =
        "SELECT r.reservation_id,r.quantity,r.borrow_date,r.return_date,r.status,c.name AS component_name,c.category FROM reservations r JOIN components c ON c.component_id=r.component_id WHERE r.student_id=? ORDER BY r.reservation_id DESC";

    con.query(sql, [req.session.user.id], function(err, rows) {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Could not load bookings.'
            });
        }

        res.json(rows);
    });
});

// -------------------- ADMIN VIEW ALL BOOKINGS --------------------

app.get('/api/admin/reservations', requireAdmin, function(req, res) {
    var sql =
        "SELECT r.reservation_id,r.student_id,r.component_id,r.quantity,r.borrow_date,r.return_date,r.status,u.name AS student_name,u.email,c.name AS component_name,c.available_quantity FROM reservations r JOIN users u ON u.user_id=r.student_id JOIN components c ON c.component_id=r.component_id ORDER BY r.reservation_id DESC";

    con.query(sql, function(err, rows) {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Could not load all bookings.'
            });
        }

        res.json(rows);
    });
});

// -------------------- APPROVE BOOKING --------------------

app.post('/api/admin/reservations/:id/approve', requireAdmin, function(req, res) {
    con.query(
        "UPDATE reservations SET status='Approved' WHERE reservation_id=? AND status='Pending'",
        [req.params.id],
        function(err, result) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Could not approve booking.'
                });
            }

            if (!result.affectedRows) {
                return res.status(400).json({
                    success: false,
                    message: 'Only pending requests can be approved.'
                });
            }

            res.json({
                success: true,
                message: 'Booking approved. Issue the component when the student collects it.'
            });
        }
    );
});

// -------------------- REJECT BOOKING --------------------

app.post('/api/admin/reservations/:id/reject', requireAdmin, function(req, res) {
    con.query(
        "UPDATE reservations SET status='Rejected' WHERE reservation_id=? AND status='Pending'",
        [req.params.id],
        function(err, result) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'Could not reject booking.'
                });
            }

            if (!result.affectedRows) {
                return res.status(400).json({
                    success: false,
                    message: 'Only pending requests can be rejected.'
                });
            }

            res.json({
                success: true,
                message: 'Booking request rejected.'
            });
        }
    );
});

// -------------------- ISSUE COMPONENT --------------------

app.post('/api/admin/reservations/:id/issue', requireAdmin, function(req, res) {
    con.beginTransaction(function(err) {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Could not start transaction.'
            });
        }

        con.query(
            "SELECT component_id,quantity,status FROM reservations WHERE reservation_id=? FOR UPDATE",
            [req.params.id],
            function(e, rr) {
                if (e || !rr.length) {
                    return con.rollback(function() {
                        res.status(404).json({
                            success: false,
                            message: 'Booking not found.'
                        });
                    });
                }

                var b = rr[0];

                if (b.status !== 'Approved') {
                    return con.rollback(function() {
                        res.status(400).json({
                            success: false,
                            message: 'Only approved bookings can be issued.'
                        });
                    });
                }

                con.query(
                    "UPDATE components SET available_quantity=available_quantity-? WHERE component_id=? AND available_quantity>=?",
                    [b.quantity, b.component_id, b.quantity],
                    function(e2, u) {
                        if (e2 || !u.affectedRows) {
                            return con.rollback(function() {
                                res.status(409).json({
                                    success: false,
                                    message: 'Insufficient available stock to issue this booking.'
                                });
                            });
                        }

                        con.query(
                            "UPDATE reservations SET status='Issued' WHERE reservation_id=?",
                            [req.params.id],
                            function(e3) {
                                if (e3) {
                                    return con.rollback(function() {
                                        res.status(500).json({
                                            success: false,
                                            message: 'Could not mark as issued.'
                                        });
                                    });
                                }

                                con.commit(function(err4) {
                                    if (err4) {
                                        return con.rollback(function() {
                                            res.status(500).json({
                                                success: false,
                                                message: 'Could not complete issue.'
                                            });
                                        });
                                    }

                                    res.json({
                                        success: true,
                                        message: 'Component marked as issued.'
                                    });
                                });
                            }
                        );
                    }
                );
            }
        );
    });
});

// -------------------- RETURN COMPONENT --------------------

app.post('/api/admin/reservations/:id/return', requireAdmin, function(req, res) {
    con.beginTransaction(function(err) {
        if (err) {
            return res.status(500).json({
                success: false,
                message: 'Could not start transaction.'
            });
        }

        con.query(
            "SELECT component_id,quantity,status FROM reservations WHERE reservation_id=? FOR UPDATE",
            [req.params.id],
            function(e, rr) {
                if (e || !rr.length) {
                    return con.rollback(function() {
                        res.status(404).json({
                            success: false,
                            message: 'Booking not found.'
                        });
                    });
                }

                var b = rr[0];

                if (b.status !== 'Issued') {
                    return con.rollback(function() {
                        res.status(400).json({
                            success: false,
                            message: 'Only issued components can be returned.'
                        });
                    });
                }

                con.query(
                    "UPDATE components SET available_quantity=available_quantity+? WHERE component_id=?",
                    [b.quantity, b.component_id],
                    function(e2) {
                        if (e2) {
                            return con.rollback(function() {
                                res.status(500).json({
                                    success: false,
                                    message: 'Could not restore stock.'
                                });
                            });
                        }

                        con.query(
                            "UPDATE reservations SET status='Returned' WHERE reservation_id=?",
                            [req.params.id],
                            function(e3) {
                                if (e3) {
                                    return con.rollback(function() {
                                        res.status(500).json({
                                            success: false,
                                            message: 'Could not update booking status.'
                                        });
                                    });
                                }

                                con.query(
                                    "INSERT INTO returns (reservation_id,return_date,condition_after_return,notes) VALUES (?,NOW(),?,?)",
                                    [
                                        req.params.id,
                                        req.body.condition_after_return || 'Good',
                                        req.body.notes || ''
                                    ],
                                    function(e4) {
                                        if (e4) {
                                            return con.rollback(function() {
                                                res.status(500).json({
                                                    success: false,
                                                    message: 'Could not save return record.'
                                                });
                                            });
                                        }

                                        con.commit(function(err5) {
                                            if (err5) {
                                                return con.rollback(function() {
                                                    res.status(500).json({
                                                        success: false,
                                                        message: 'Could not complete return.'
                                                    });
                                                });
                                            }

                                            res.json({
                                                success: true,
                                                message: 'Return confirmed. Component is available again.'
                                            });
                                        });
                                    }
                                );
                            }
                        );
                    }
                );
            }
        );
    });
});

// -------------------- STATIC WEBSITE FILES --------------------

app.use(express.static(__dirname));

// -------------------- START SERVER AFTER DATABASE CONNECTS --------------------

var PORT = process.env.PORT || 9000;

con.connect(function(err) {
    if (err) {
        console.error('MySQL connection failed:', err.message);
        process.exit(1);
    }

    console.log('Connected to ReuseLab database.');

    app.listen(PORT, '0.0.0.0', function() {
        console.log('ReuseLab running on port ' + PORT);
    });
});
