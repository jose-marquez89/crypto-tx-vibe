import React from 'react';
import { AppBar, Toolbar, Typography, Button, Link } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';

const NavBar = () => {
  return (
    <AppBar position="static">
      <Toolbar>
        <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
          <Link component={RouterLink} to="/" color="inherit" underline="none">
            Crypto Tax Tracker
          </Link>
        </Typography>
        <Button color="inherit" component={RouterLink} to="/how-to">
          How To
        </Button>
      </Toolbar>
    </AppBar>
  );
};

export default NavBar;